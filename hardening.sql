-- Apply on managed Supabase when the dashboard created the automatic RLS trigger.
begin;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
create policy deny_clients on drape_private.accounts for all to anon, authenticated using(false) with check(false);
create policy deny_clients on drape_private.images for all to anon, authenticated using(false) with check(false);
create policy deny_clients on drape_private.sessions for all to anon, authenticated using(false) with check(false);
create policy deny_clients on drape_private.limits for all to anon, authenticated using(false) with check(false);
commit;
