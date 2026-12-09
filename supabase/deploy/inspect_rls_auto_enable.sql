-- Read-only catalog check. No application identities or data returned.
select p.oid::regprocedure as function_name,p.prorettype::regtype as return_type,
 p.pronargs as argument_count,p.prosecdef as security_definer,
 pg_get_userbyid(p.proowner) as function_owner,p.proconfig as function_settings,
 p.proacl as original_acl,
 exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE') as public_execute,
 has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute,
 (select coalesce(jsonb_agg(jsonb_build_object('name',e.evtname,'event',e.evtevent,'enabled',e.evtenabled,'tags',e.evttags)),'[]'::jsonb) from pg_event_trigger e where e.evtfoid=p.oid) as event_triggers
from pg_proc p where p.oid=to_regprocedure('public.rls_auto_enable()');
