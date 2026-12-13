-- Read-only aggregate inventory; no identities, credentials, events or private content.
select jsonb_build_object(
 'dispatcherReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc)='11ed043a1bb173f8868b03c7a41618f7' and prosecdef and proconfig=array['search_path=""']::text[]),
 'privateLeagueTables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results') and c.relrowsecurity),
 'clientTablePrivileges',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results') and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'))),
 'clientHelperPrivileges',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_breakaway_social' and p.proname in('league_credit','league_settle','league_view') and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
 'authenticatedRpc',has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'anonymousRpc',has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'oversizedOpenCohorts',(select count(*) from (select c.id from app_breakaway_social.league_cohorts c join app_breakaway_social.league_members m on m.cohort_id=c.id where c.settled_at is null group by c.id having count(*)>15) oversized),
 'cohorts',(select count(*) from app_breakaway_social.league_cohorts),
 'members',(select count(*) from app_breakaway_social.league_members),
 'leagueXp',(select coalesce(sum(xp),0) from app_breakaway_social.league_members),
 'results',(select count(*) from app_breakaway_social.league_results),
 'podiums',(select count(*) from app_breakaway_social.league_results where podium),
 'activatedAt',(select activated_at from app_breakaway_social.league_config where singleton),
 'authCount',(select count(*) from auth.users),
 'profileCount',(select count(*) from app_breakaway_social.profiles),
 'practiceEventCount',(select count(*) from app_breakaway_social.practice_events),
 'league_settleInstalled',exists(select 1 from pg_proc where oid='app_breakaway_social.league_settle(date)'::regprocedure and md5(prosrc)='a11027b323ede5854d1db48f78f00be4' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_creditInstalled',exists(select 1 from pg_proc where oid='app_breakaway_social.league_credit(uuid,timestamp with time zone,integer)'::regprocedure and md5(prosrc)='106ade1705db32224cccd25c5f56ea77' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_viewInstalled',exists(select 1 from pg_proc where oid='app_breakaway_social.league_view(uuid)'::regprocedure and md5(prosrc)='6acd075bce8787da2b741cdb5aaf5fca' and not prosecdef and proconfig=array['search_path=""']::text[])
) as league_policy_postflight;
