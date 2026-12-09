-- Disposable PostgreSQL fixture only: old deployed state with real competitions at ID 4.
update app_breakaway_social.league_config set activated_at=now()-interval '1 day';
insert into auth.users(id,email_confirmed_at,is_anonymous)
select ('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now(),false from generate_series(1,60) i;
insert into app_breakaway_social.profiles(user_id,name,handle,listed)
select id,'Retirement','retirement_'||right(id::text,12),true from auth.users;
insert into app_breakaway_social.league_tiers(user_id,tier)
select id,case when right(id::text,12)::int<=18 then 4 else 5 end from auth.users;
do $$ declare wk date:=date_trunc('week',clock_timestamp() at time zone 'UTC')::date; cid uuid; begin
 -- Two active legacy cohorts with ordinal collisions at the new tier. Never merge them.
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,4,1) returning id into cid;
 insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp,joined_at)
 select cid,('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,wk,100-i,now()+i*interval '1 second' from generate_series(1,18) i;
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,4,2) returning id into cid;
 insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) values(cid,'30000000-0000-0000-0000-000000000019',wk,73);
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,5,1) returning id into cid;
 insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) values(cid,'30000000-0000-0000-0000-000000000020',wk,41);
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal,settled_at) values(wk,5,2,now());
 -- Genuine old settled record is immutable, even its legacy tier IDs.
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal,settled_at) values(wk-14,4,1,now()) returning id into cid;
 insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) values(cid,'30000000-0000-0000-0000-000000000001',wk-14,80);
 insert into app_breakaway_social.league_results
 select id,2,18,xp,4,'held',true from app_breakaway_social.league_members where cohort_id=cid;
 -- Elapsed but unfinalized legacy competition also needs the new tier contract.
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk-7,4,1) returning id into cid;
 insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp)
 select cid,('30000000-0000-0000-0000-'||lpad((i+20)::text,12,'0'))::uuid,wk-7,100-i from generate_series(1,18) i;
end $$;
-- Deletion tombstone occupies its same competitive slot across upgrade.
delete from auth.users where id='30000000-0000-0000-0000-000000000018';
