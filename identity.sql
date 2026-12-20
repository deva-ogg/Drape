begin;
alter table drape_private.accounts add column google_id text unique, add column recovery_hash text;
create function drape_private.identity_action(action text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k text := current_setting('request.headers',true)::jsonb ->> 'x-drape-server';
 a drape_private.accounts%rowtype;
 g text := nullif(args->>'google','');
begin
 if k is null or encode(sha256(convert_to(k,'UTF8')),'hex') <> '@DIGEST@' then raise insufficient_privilege; end if;
 if action in ('google','google_reset') and g is not null then
  select * into a from drape_private.accounts where google_id=g for update;
  if action='google' then
   if a.id is null then
    if args->>'join' is distinct from 'yes' then return '{"status":404}'; end if;
    insert into drape_private.accounts(handle,verifier,google_id) values(args->>'handle',args->>'verifier',g) returning * into a;
   end if;
   insert into drape_private.sessions(token_hash,owner_id) values(args->>'newToken',a.id);
   return jsonb_build_object('handle',a.handle);
  end if;
 elsif action='recover' then
  select * into a from drape_private.accounts where handle=args->>'handle' and recovery_hash=args->>'recovery' for update;
 elsif action in ('methods','link','issue','unlink') then
  select ac.* into a from drape_private.accounts ac join drape_private.sessions se on ac.id=se.owner_id where se.token_hash=args->>'session' and se.expires_at>now() for update of ac;
  if a.id is null then return '{"status":401}'; end if;
  if action='methods' then return jsonb_build_object('linked',a.google_id is not null,'code',a.recovery_hash is not null); end if;
  if a.verifier is distinct from args->>'old' or a.handle is distinct from args->>'handle' then return '{"status":401}'; end if;
  if action='issue' then
   update drape_private.accounts set recovery_hash=args->>'recovery' where id=a.id;
  elsif action='unlink' then
   update drape_private.accounts set google_id=null where id=a.id;
   delete from drape_private.sessions where owner_id=a.id and token_hash<>args->>'session';
  elsif g is not null and a.google_id is null then
   update drape_private.accounts set google_id=g where id=a.id;
  else return '{"status":409}'; end if;
  return '{"ok":true}';
 else raise insufficient_privilege; end if;
 if a.id is null then return '{"status":401}'; end if;
 update drape_private.accounts set verifier=args->>'replacement',recovery_hash=null where id=a.id;
 delete from drape_private.sessions where owner_id=a.id;
 return '{"ok":true}';
exception when unique_violation then return '{"status":409}';
end $$;
revoke execute on function drape_private.identity_action(text,jsonb) from public,anon,authenticated;
grant execute on function drape_private.identity_action(text,jsonb) to anon;
create function public.drape_identity(action text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$select drape_private.identity_action(action,args)$$;
revoke execute on function public.drape_identity(text,jsonb) from public,anon,authenticated;
grant execute on function public.drape_identity(text,jsonb) to anon;
commit;
