-- Read-only aggregate metadata. No identities, emails, JWTs, summaries or private records.
select jsonb_build_object(
 'dispatcherReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc) in ('e0151e0053081fd3f287c91eb5771d31','11ed043a1bb173f8868b03c7a41618f7') and prosecdef and proconfig=array['search_path=""']::text[]),
 'dispatcherInstalled',exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc)='11ed043a1bb173f8868b03c7a41618f7' and prosecdef and proconfig=array['search_path=""']::text[]),
 'publicationStorageExists',to_regclass('app_breakaway_social.progress_publications') is not null,
 'publicationStorageRls',exists(select 1 from pg_class where oid=to_regclass('app_breakaway_social.progress_publications') and relrowsecurity),
 'publicationClientTablePrivileges',(select count(*) from pg_class where oid=to_regclass('app_breakaway_social.progress_publications') and (has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE'))),
 'publicationClientHelperPrivileges',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_breakaway_social' and p.proname in('progress_track_levels','publish_progress','player_progress') and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
 'authenticatedRpc',has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'anonymousRpc',has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'profileCount',(select count(*) from app_breakaway_social.profiles),
 'practiceCount',(select count(*) from app_breakaway_social.practice_events),
 'dailyXpRows',(select count(*) from app_breakaway_social.daily_xp),
 'cohortCount',(select count(*) from app_breakaway_social.league_cohorts),
 'memberCount',(select count(*) from app_breakaway_social.league_members),
 'resultCount',(select count(*) from app_breakaway_social.league_results),
 'progress_track_levelsInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.progress_track_levels()') and md5(prosrc)='1f624231b6a37ddbe1ea35fcf8d80745' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'publish_progressInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.publish_progress(uuid,jsonb)') and md5(prosrc)='58c9515f88040501a2f0441ccd7e8ec2' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'player_progressInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.player_progress(uuid,uuid)') and md5(prosrc)='c41d027d04b52da3c5c75752b31c5725' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'publicationCount',(select count(*) from app_breakaway_social.progress_publications)
) as player_progress_postflight;
