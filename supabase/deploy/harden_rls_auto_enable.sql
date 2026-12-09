-- Separate reversible hardening of an existing hosted helper; does not change its body,
-- owner, security-definer setting, event registration, Auth settings or application data.
-- First save inspect_rls_auto_enable.sql's original_acl for an exact grant restoration.
begin;
do $guard$ declare fn oid:=to_regprocedure('public.rls_auto_enable()'); begin
 if fn is null or not exists(select 1 from pg_proc where oid=fn and prorettype='event_trigger'::regtype and pronargs=0)
  or not exists(select 1 from pg_event_trigger where evtfoid=fn and evtenabled<>'D') then
  raise exception 'Expected enabled zero-argument event-trigger helper was not found; no privileges changed.';
 end if;
end $guard$;
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
commit;
