-- Read-only hosted postflight. No identities, events, sessions, or keys are returned.
select jsonb_build_object(
 'dispatcherMatches',md5(pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure))='3388e36606cde19de45af9ba23725035',
 'activationRows',(select count(*) from app_breakaway_social.league_config),
 'activatedAt',(select activated_at from app_breakaway_social.league_config where singleton),
 'privateLeagueTables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results') and c.relrowsecurity),
 'clientTablePrivileges',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results') and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'))),
 'clientHelperPrivileges',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_breakaway_social' and p.proname in('league_credit','league_settle','league_view') and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
 'authenticatedRpc',has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'anonymousRpc',has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'cohorts',(select count(*) from app_breakaway_social.league_cohorts),
 'members',(select count(*) from app_breakaway_social.league_members),
 'results',(select count(*) from app_breakaway_social.league_results),
 'authCount',(select count(*) from auth.users),
 'profileCount',(select count(*) from app_breakaway_social.profiles),
 'eventCount',(select count(*) from app_breakaway_social.practice_events)
) as weekly_league_verification;
