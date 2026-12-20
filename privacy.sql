-- Drape database. Only the SHA-256 digest of the server credential belongs here.
begin;
create schema drape_private;
revoke all on schema drape_private from public, anon, authenticated;
create table drape_private.accounts (
 id uuid primary key default gen_random_uuid(),
 handle text unique not null check (handle ~ '^[a-z0-9_]{3,24}$'),
 verifier text not null,
 wardrobe jsonb,
 revision integer not null default 0
);
create table drape_private.sessions (
 token_hash text primary key check(length(token_hash)=64),
 owner_id uuid not null references drape_private.accounts on delete cascade,
 expires_at timestamptz not null default now()+interval '14 days'
);
create index drape_sessions_expiry on drape_private.sessions(expires_at);
create index drape_session_owner on drape_private.sessions(owner_id);
create table drape_private.images (
 owner_id uuid not null references drape_private.accounts on delete cascade,
 piece text not null,
 jpeg text not null check(length(jpeg) between 24 and 2000000),
 primary key(owner_id,piece)
);
create table drape_private.limits (
 bucket text primary key, until_at timestamptz not null, n integer not null
);
create index drape_limit_expiry on drape_private.limits(until_at);
alter table drape_private.accounts enable row level security;
alter table drape_private.sessions enable row level security;
alter table drape_private.images enable row level security;
alter table drape_private.limits enable row level security;
revoke all on all tables in schema drape_private from public,anon,authenticated;

-- Only the backend can authenticate. Session-bound operations never accept an owner ID.
create function drape_private.dispatch(action text, args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k text := current_setting('request.headers',true)::jsonb ->> 'x-drape-server';
 a drape_private.accounts%rowtype;
 keyname text;
 times int;
 cap int;
 snapshot jsonb;
 batch jsonb;
 cursor_id text;
begin
 if k is null or encode(sha256(convert_to(k,'UTF8')),'hex') <> '@DIGEST@' then
    raise insufficient_privilege;
 end if;
 if action='attempt' then
   delete from drape_private.limits where until_at<=now();
   delete from drape_private.sessions where expires_at<=now();
   foreach keyname in array array['ip:'||(args->>'ip'),'name:'||(args->>'handle')] loop
     cap:=case when keyname like 'ip:%' then 40 else 12 end;
     insert into drape_private.limits as l values(keyname,now()+interval '15 minutes',1)
       on conflict(bucket) do update set n=l.n+1 returning n into times;
     if times>cap then return '{"status":429}'::jsonb; end if;
   end loop;
   select * into a from drape_private.accounts where handle=args->>'handle';
   return jsonb_build_object('verifier',a.verifier);
 end if;
 if action in ('create','enter') then
   if action='create' then
     insert into drape_private.accounts(handle,verifier) values(args->>'handle',args->>'verifier')
     on conflict do nothing returning * into a;
   else
     select * into a from drape_private.accounts where handle=args->>'handle' and verifier=args->>'verifier' for update;
   end if;
   if a.id is null then return '{"status":401}'::jsonb; end if;
   insert into drape_private.sessions(token_hash,owner_id) values(args->>'newToken',a.id);
   delete from drape_private.limits where bucket='name:'||a.handle;
   return jsonb_build_object('handle',a.handle);
 end if;
 if action in ('load','info','page') then
   select ac.id,ac.handle,ac.revision,case when action='load' then ac.wardrobe end
     into a.id,a.handle,a.revision,a.wardrobe
     from drape_private.accounts ac join drape_private.sessions se on ac.id=se.owner_id
     where se.token_hash=args->>'session' and se.expires_at>now();
 else
   select ac.* into a from drape_private.accounts ac join drape_private.sessions se on ac.id=se.owner_id
   where se.token_hash=args->>'session' and se.expires_at>now() for update of ac;
 end if;
 if a.id is null then return '{"status":401}'::jsonb; end if;
 if action in ('load','page') then
   if action='page' and (a.revision is distinct from (args->>'revision')::int or a.handle is distinct from args->>'handle') then return '{"status":409}'; end if;
   with sizes as (
    select piece,sum(octet_length(jpeg)) over(order by piece) as bytes
    from drape_private.images where owner_id=a.id and piece>coalesce(args->>'after','')
   )
   select coalesce(jsonb_object_agg(im.piece,im.jpeg) filter(where s.bytes<=3000000),'{}'),
     case when max(s.bytes)>3000000 then max(s.piece) filter(where s.bytes<=3000000) end
   into batch,cursor_id from sizes s join drape_private.images im on im.owner_id=a.id and im.piece=s.piece;
   return jsonb_build_object('handle',a.handle,'revision',a.revision,'wardrobe',a.wardrobe,'images',batch,'next',cursor_id);
 elsif action='info' then
   return jsonb_build_object('handle',a.handle,'revision',a.revision);
 elsif action='save' then
   if a.revision is distinct from (args->>'revision')::int or a.handle is distinct from args->>'handle' then
     return '{"status":409}'::jsonb;
   end if;
   snapshot:=args->'wardrobe';
   if jsonb_array_length(snapshot->'items')>166 or octet_length(snapshot::text)>500000 then
      return '{"status":413}'::jsonb;
   end if;
   insert into drape_private.images(owner_id,piece,jpeg)
   select a.id,key,value from jsonb_each_text(args->'images')
   on conflict(owner_id,piece) do update set jpeg=excluded.jpeg;
   delete from drape_private.images where owner_id=a.id and piece not in
     (select value->>'id' from jsonb_array_elements(snapshot->'items'));
   if exists(select from jsonb_array_elements(snapshot->'items') x where not (x ? 'sample')
     and not exists(select from drape_private.images where owner_id=a.id and piece=x->>'id')) then
     raise check_violation;
   end if;
   update drape_private.accounts set wardrobe=snapshot,revision=revision+1 where id=a.id;
   return jsonb_build_object('revision',a.revision+1);
 elsif action='password' then
   if a.verifier is distinct from args->>'old' then return '{"status":401}'::jsonb; end if;
   update drape_private.accounts set verifier=args->>'replacement' where id=a.id;
   delete from drape_private.sessions where owner_id=a.id;
   return '{"ok":true}';
 elsif action in ('logout','everywhere') then
   delete from drape_private.sessions where owner_id=a.id and (action='everywhere' or token_hash=args->>'session');
   return '{"ok":true}';
 end if;
 raise insufficient_privilege;
end $$;
revoke execute on function drape_private.dispatch(text,jsonb) from public,anon,authenticated;
grant usage on schema drape_private to anon;
grant execute on function drape_private.dispatch(text,jsonb) to anon;
create function public.drape_api(action text, args jsonb) returns jsonb language sql security invoker set search_path=''
as $$select drape_private.dispatch(action,args)$$;
revoke execute on function public.drape_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.drape_api(text,jsonb) to anon;
commit;
