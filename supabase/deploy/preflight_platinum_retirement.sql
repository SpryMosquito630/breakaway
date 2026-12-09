-- Read-only. Aggregate counts and reviewed-definition flags only; no identities or secrets.
select jsonb_build_object(
 'database',current_database(),
 'dispatcherReviewed',md5(pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure))='3388e36606cde19de45af9ba23725035',
 'league_settleReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.league_settle(date)'::regprocedure and md5(prosrc) in ('b65ce676b328da3350df2ecc54e35d49','ee21790d7dcedad869d6f7bf6311cf15') and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_creditReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.league_credit(uuid,timestamp with time zone,integer)'::regprocedure and md5(prosrc) in ('4b87020695d343b9b2a40a8aa326c59e','b7717ae526206958d2fa40b1254b6c4d') and not prosecdef and proconfig=array['search_path=""']::text[]),
 'league_viewReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.league_view(uuid)'::regprocedure and md5(prosrc) in ('b164d2dfdd22be7630981fd491644ffd','f67f55aa44f7fc74f29dbdaa15f9aaec') and not prosecdef and proconfig=array['search_path=""']::text[]),
 'retiredUserTiers',(select count(*) from app_breakaway_social.league_tiers where tier=4),
 'openRetiredCohorts',(select count(*) from app_breakaway_social.league_cohorts where tier=4 and settled_at is null),
 'openRetiredMembers',(select count(*) from app_breakaway_social.league_members m join app_breakaway_social.league_cohorts c on c.id=m.cohort_id where c.tier=4 and c.settled_at is null),
 'settledHistoricalRetiredCohorts',(select count(*) from app_breakaway_social.league_cohorts where tier=4 and settled_at is not null),
 'cohorts',(select count(*) from app_breakaway_social.league_cohorts),
 'members',(select count(*) from app_breakaway_social.league_members),
 'leagueXp',(select coalesce(sum(xp),0) from app_breakaway_social.league_members),
 'results',(select count(*) from app_breakaway_social.league_results),
 'podiums',(select count(*) from app_breakaway_social.league_results where podium),
 'activatedAt',(select activated_at from app_breakaway_social.league_config where singleton),
 'authCount',(select count(*) from auth.users),
 'profileCount',(select count(*) from app_breakaway_social.profiles),
 'practiceEventCount',(select count(*) from app_breakaway_social.practice_events)
) as platinum_retirement_preflight;
