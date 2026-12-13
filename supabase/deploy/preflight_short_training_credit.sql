-- Read-only catalog metadata. No accounts, identities, event records or summaries.
select jsonb_build_object(
 'dispatcherHash',(select md5(prosrc) from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)')),
 'dispatcherReviewed',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc) in ('7d8bba701ce2fabb705f3791ecb1891f','c8b66c643e11a5829096766f328f0270') and prosecdef and proconfig=array['search_path=""']::text[]),
 'dispatcherInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc)='c8b66c643e11a5829096766f328f0270' and prosecdef and proconfig=array['search_path=""']::text[]),
 'durationConstraintReviewed',exists(select 1 from pg_constraint where conrelid=to_regclass('app_breakaway_social.practice_events') and conname='practice_events_seconds_check' and contype='c' and convalidated and pg_get_constraintdef(oid) in ('CHECK (((seconds >= 30) AND (seconds <= 21600)))','CHECK (((seconds >= 1) AND (seconds <= 21600)))')),
 'durationConstraintInstalled',exists(select 1 from pg_constraint where conrelid=to_regclass('app_breakaway_social.practice_events') and conname='practice_events_seconds_check' and contype='c' and convalidated and pg_get_constraintdef(oid)='CHECK (((seconds >= 1) AND (seconds <= 21600)))'),
 'privateStorageAndRls',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='app_breakaway_social' and c.relkind='r'
 and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))),
 'privateHelpers',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='app_breakaway_social' and p.oid<>to_regprocedure('app_breakaway_social.dispatch(text,jsonb)')
 and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
 'accessReviewed',((not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='app_breakaway_social' and c.relkind='r'
 and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')))) and (not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='app_breakaway_social' and p.oid<>to_regprocedure('app_breakaway_social.dispatch(text,jsonb)')
 and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))))
 and has_schema_privilege('authenticated','app_breakaway_social','USAGE')
 and not has_schema_privilege('anon','app_breakaway_social','USAGE')
 and not has_schema_privilege('authenticated','app_breakaway_social','CREATE')
 and not has_schema_privilege('anon','app_breakaway_social','CREATE')
 and has_function_privilege('authenticated','app_breakaway_social.dispatch(text,jsonb)','EXECUTE')
 and not has_function_privilege('anon','app_breakaway_social.dispatch(text,jsonb)','EXECUTE')
 and has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE')
 and not has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE')
 and exists(select 1 from pg_proc where oid=to_regprocedure('public.breakaway_social_call(text,jsonb)') and not prosecdef and proconfig=array['search_path=""']::text[]))
) as short_training_credit_metadata;
