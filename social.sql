begin;
create table drape_private.posts(
 id integer generated always as identity primary key,
 author text references drape_private.accounts(handle) on delete cascade,
 created timestamptz default now(), week integer, parent integer references drape_private.posts on delete set null,
 body jsonb not null
);
create index posts_author on drape_private.posts(author,id);
create index posts_week on drape_private.posts(week,id);
create index posts_parent on drape_private.posts(parent);
create table drape_private.events(
 id integer generated always as identity primary key,
 actor text not null references drape_private.accounts(handle) on delete cascade,
 kind text not null, post integer references drape_private.posts on delete cascade,
 target text default '', val text default '', created timestamptz default now()
);
create unique index unique_action on drape_private.events(actor,kind,coalesce(post,0),target) where kind<>'comment';
create index by_post on drape_private.events(post,kind,id);
create index by_author on drape_private.events(actor,kind,created);
create index by_target on drape_private.events(target,kind);
alter table drape_private.posts enable row level security;
alter table drape_private.events enable row level security;
revoke all on drape_private.posts,drape_private.events from public,anon,authenticated;
create policy deny_clients on drape_private.posts for all to anon,authenticated using(false) with check(false);
create policy deny_clients on drape_private.events for all to anon,authenticated using(false) with check(false);
insert into drape_private.posts(body) values
('{"caption":"Dinner after dark","samples":[5,6,2,14]}'),
('{"caption":"Sunday in the city","samples":[8,1,11,3]}'),
('{"caption":"Soft tailoring","samples":[0,9,14,2]}');
create function drape_private.social_action(action text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k text:=current_setting('request.headers',true)::jsonb->>'x-drape-server';
 me text; who text:=args->>'who'; mode text:=args->>'mode'; pid int:=(args->>'post')::int;
 cid int:=(args->>'comment')::int; wk int:=(args->>'week')::int;
 v text:=args->>'value'; ownername text; hidden text[]; result jsonb; profile jsonb; rec jsonb;
begin
 if k is null or encode(sha256(convert_to(k,'UTF8')),'hex') <> '@DIGEST@' then raise insufficient_privilege; end if;
 select a.handle into me from drape_private.accounts a join drape_private.sessions s on a.id=s.owner_id
 where s.token_hash=args->>'session' and s.expires_at>now() and a.handle=args->>'handle';
 if me is null then return '{"status":401}'; end if;
 if action<>'feed' and action<>'thread' then perform pg_advisory_xact_lock(738,hashtext(me)); end if;
 select array(select case when actor=me then target else actor end from drape_private.events where kind='block' and (actor=me or target=me)) into hidden;
 if action='unblock' then
  delete from drape_private.events where actor=me and kind='block' and target=who;
  return '{"ok":true}';
 end if;
 if who is not null and who<>me and (who=any(hidden) or not exists(select from drape_private.posts where author=who) and not exists(select from drape_private.events where actor=who and kind in ('comment','bio'))) then return '{"status":404}'; end if;
 if pid is not null then
  select coalesce(author,'Studio') into ownername from drape_private.posts where id=pid and coalesce(author,'Studio')<>all(hidden) and not exists(select from drape_private.events where actor=me and kind='report' and post=pid);
  if ownername is null then return '{"status":404}'; end if;
 end if;
 if action='feed' then
  if mode='profile' then
   select jsonb_build_object('bio',max(val) filter(where actor=who and kind='bio'),'followers',count(*) filter(where target=who and kind='follow' and actor<>all(hidden)),'following',bool_or(actor=me and target=who and kind='follow'),'blocked',jsonb_agg(target) filter(where kind='block' and actor=me and who=me)) into profile from drape_private.events where target=who or actor=who;
  end if;
  select jsonb_agg(x.obj order by x.id desc) into result from (
   select p.id,p.body||jsonb_build_object('id',p.id,'author',p.author,'created',p.created,'week',p.week,'parent',r.id,'credit',coalesce(r.author,'Studio'))||
    (select jsonb_build_object('likes',count(*) filter(where kind='like'),'comments',count(*) filter(where kind='comment'),'average',round(avg(case when kind='rate' then val::int end),1),'rating',max(val) filter(where actor=me and kind='rate'),'liked',bool_or(actor=me and kind='like'),'saved',bool_or(actor=me and kind='save')) from drape_private.events where post=p.id and actor<>all(hidden) and not exists(select from drape_private.events f where f.actor=me and f.kind='flag' and f.target=events.id::text)) obj
   from drape_private.posts p left join drape_private.posts r on r.id=p.parent and coalesce(r.author,'Studio')<>all(hidden) and not exists(select from drape_private.events where actor=me and kind='report' and post=r.id)
   where p.id<coalesce((args->>'before')::int,2147483647) and coalesce(p.author,'Studio')<>all(hidden)
   and not exists(select from drape_private.events where actor=me and kind='report' and post=p.id)
   and case mode when 'profile' then p.author=who when 'week' then p.week=wk when 'advice' then p.body->>'advice'='true'
    when 'single' then p.id=pid when 'saved' then exists(select from drape_private.events where actor=me and post=p.id and kind='save')
    when 'following' then exists(select from drape_private.events where actor=me and kind='follow' and target=p.author) else true end
   order by p.id desc limit 6
  ) x;
  return jsonb_build_object('posts',coalesce(result,'[]'),'profile',profile);
 elsif action='thread' then
  select jsonb_agg(t order by t.id desc) into result from (select id,actor,val from drape_private.events e where post=pid and kind='comment' and actor<>all(hidden) and id<coalesce((args->>'before')::int,2147483647) and not exists(select from drape_private.events where actor=me and kind='flag' and target=e.id::text) order by id desc limit 40) t;
  return jsonb_build_object('comments',coalesce(result,'[]'));
 elsif action='publish' then
  if (select count(*) from drape_private.posts where author=me and created>now()-interval '24 hours')>=12 or (select count(*) from drape_private.posts where author=me)>=100 then return '{"status":429}'; end if;
  select wardrobe->'items' into rec from drape_private.accounts where handle=me and revision=(args->>'revision')::int;
  if rec is null or exists(select from jsonb_array_elements(args->'ids') i where not exists(select from jsonb_array_elements(rec) a where a->'id'=i and a->>'sample' is null)) then return '{"status":409}'; end if;
  insert into drape_private.posts(author,week,parent,body) values(me,wk,pid,args->'body') returning id into pid;
  return jsonb_build_object('id',pid);
 elsif action='remove' then
  delete from drape_private.posts where id=pid and author=me;
 elsif action='erase' then
  delete from drape_private.events where id=cid and kind='comment' and post=pid and (actor=me or ownername=me);
 elsif action in ('block','follow') and who<>me then
  if action='block' then delete from drape_private.events where kind='follow' and ((actor=me and target=who) or (actor=who and target=me)); end if;
  delete from drape_private.events where actor=me and kind=action and target=who;
  if v='yes' then insert into drape_private.events(actor,kind,target) values(me,action,who); end if;
 elsif action='bio' then
  delete from drape_private.events where actor=me and kind='bio';
  insert into drape_private.events(actor,kind,val) values(me,action,v);
 elsif action in ('like','save','rate','comment','flag','report') then
  if action in ('rate','report') and ownername=me then return '{"status":400}'; end if;
  if action='comment' and (select count(*) from drape_private.events where actor=me and kind='comment' and created>now()-interval '1 minute')>=8 then return '{"status":429}'; end if;
  if action='flag' and not exists(select from drape_private.events where id=cid and post=pid and kind='comment' and actor<>me and actor<>all(hidden)) then return '{"status":404}'; end if;
  if action in ('like','rate','save') then delete from drape_private.events where actor=me and post=pid and kind=action; end if;
  if v<>'' or action='comment' then insert into drape_private.events(actor,kind,post,target,val) values(me,action,pid,coalesce(cid::text,''),v) on conflict do nothing; end if;
 else raise insufficient_privilege; end if;
 return '{"ok":true}';
end $$;
revoke execute on function drape_private.social_action(text,jsonb) from public,anon,authenticated;
grant execute on function drape_private.social_action(text,jsonb) to anon;
create function public.drape_social(action text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$select drape_private.social_action(action,args)$$;
revoke execute on function public.drape_social(text,jsonb) from public,anon,authenticated;
grant execute on function public.drape_social(text,jsonb) to anon;
commit;
