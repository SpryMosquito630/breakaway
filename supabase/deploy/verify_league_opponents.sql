-- Read-only structure/cohort-count checks; no owner data, practice, profiles or Auth.
begin read only;
set local search_path=pg_catalog;
select jsonb_build_object(
 'dispatcherReviewed',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc)='c8b66c643e11a5829096766f328f0270' and prosecdef and proconfig=array['search_path=""']::text[]),
 'storageAccessReviewed',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results','league_computers') and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'))),
 'oversizedOpenCohorts',(select count(*) from (select c.id from app_breakaway_social.league_cohorts c join app_breakaway_social.league_members m on m.cohort_id=c.id where c.settled_at is null group by c.id having count(*)>15) x),
 'computerTablePresent',to_regclass('app_breakaway_social.league_computers') is not null,
 'computerTableReviewed',(to_regclass('app_breakaway_social.league_computers') is null or (select md5(jsonb_build_object('columns',(select jsonb_agg(jsonb_build_array(attname,atttypid,attnotnull,attidentity,attgenerated,atthasdef) order by attnum) from pg_attribute where attrelid=c.oid and attnum>0 and not attisdropped),'constraints',(select jsonb_agg(jsonb_build_array(contype,pg_get_constraintdef(oid)) order by contype,pg_get_constraintdef(oid)) from pg_constraint where conrelid=c.oid),'triggers',(select count(*) from pg_trigger where tgrelid=c.oid and not tgisinternal),'policies',(select count(*) from pg_policy where polrelid=c.oid),'rules',(select count(*) from pg_rewrite where ev_class=c.oid),'inheritance',(select count(*) from pg_inherits where inhrelid=c.oid or inhparent=c.oid),'kind',c.relkind)::text) from pg_class c where c.oid=to_regclass('app_breakaway_social.league_computers'))='f99a869267620dc9156318fc809d4dba'),
 'cohorts',(select count(*) from app_breakaway_social.league_cohorts),
 'activatedAt',(select activated_at from app_breakaway_social.league_config where singleton),
 'authenticatedRpc',has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'anonymousRpc',has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'league_settleInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.league_settle(date)') and md5(prosrc)='472846b04430b1f525b816695d269b0f' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_creditInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.league_credit(uuid,timestamp with time zone,integer)') and md5(prosrc)='0958e2da720954da15bfc591099fb684' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_viewInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.league_view(uuid)') and md5(prosrc)='1555780826f739e3aa3af19c3533fc33' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_fillInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.league_fill(uuid)') and md5(prosrc)='711f4ad4679dbf83fb12a9044ed17737' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_standingsInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.league_standings(uuid,timestamp with time zone)') and md5(prosrc)='436113c25b42b5b8044e7b4231d79bef' and not prosecdef and proconfig=array['search_path=""']::text[])
);
commit;
