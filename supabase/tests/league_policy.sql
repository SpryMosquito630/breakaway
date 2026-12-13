-- Disposable DB only. Synthetic policy matrix; every effect rolls back.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous)
select ('60000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now(),false from generate_series(1,15) i;
insert into app_breakaway_social.profiles(user_id,name,handle,listed)
select id,'Policy fixture','policy_'||right(id::text,12),true from auth.users;
do $$ declare level int; n int; cid uuid; r jsonb; wk date:=date_trunc('week',now() at time zone 'UTC')::date; expected_up int; expected_down int; begin
 foreach level in array array[1,2,3,5,6,7,8,9,10] loop
  insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,level,100) returning id into cid;
  insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp,joined_at)
  select cid,('60000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,wk,100-i,now()+i*interval '1 second' from generate_series(1,15) i;
  r:=app_breakaway_social.league_view('60000000-0000-0000-0000-000000000001');
  expected_up:=case when level=10 then 0 else 11 end;
  expected_down:=case when level=1 then 0 else 4 end;
  if (r->>'capacity')::int<>15 or (r->>'promotionCount')::int<>expected_up or (r->>'demotionCount')::int<>expected_down then raise exception 'Tier policy bounds wrong: %',level;end if;
  if level not in(1,10) and (exists(select 1 from jsonb_array_elements(r->'items') x where x->>'zone'='hold') or (r->>'promotionRankEnd')::int<>11 or (r->>'demotionRankStart')::int<>12) then raise exception 'Full normal tier has hold gap';end if;
  update app_breakaway_social.league_cohorts set week_start=wk-7 where id=cid;
  update app_breakaway_social.league_members set week_start=wk-7 where cohort_id=cid;
  perform app_breakaway_social.league_settle(wk);
  if (select count(*) from app_breakaway_social.league_results rr join app_breakaway_social.league_members m on m.id=rr.member_id where m.cohort_id=cid and rr.outcome='promoted')<>expected_up
   or (select count(*) from app_breakaway_social.league_results rr join app_breakaway_social.league_members m on m.id=rr.member_id where m.cohort_id=cid and rr.outcome='demoted')<>expected_down
   or exists(select 1 from app_breakaway_social.league_results rr join app_breakaway_social.league_members m on m.id=rr.member_id where m.cohort_id=cid and (rr.next_tier not between 1 and 10 or rr.next_tier=4)) then raise exception 'Tier settlement wrong: %',level;end if;
  delete from app_breakaway_social.league_results where member_id in(select id from app_breakaway_social.league_members where cohort_id=cid);
  delete from app_breakaway_social.league_members where cohort_id=cid;
  delete from app_breakaway_social.league_cohorts where id=cid;
 end loop;
 for n in 1..14 loop
  insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,2,100) returning id into cid;
  insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp)
  select cid,('60000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,wk,20 from generate_series(1,n) i;
  r:=app_breakaway_social.league_view('60000000-0000-0000-0000-000000000001');
  if (r->>'promotionCount')::int<>n or (r->>'demotionCount')::int<>0 or exists(select 1 from jsonb_array_elements(r->'items') x where x->>'zone'<>'promotion') then raise exception 'Sparse positive policy wrong: %',n;end if;
  update app_breakaway_social.league_cohorts set week_start=wk-7 where id=cid;
  update app_breakaway_social.league_members set week_start=wk-7 where cohort_id=cid;
  perform app_breakaway_social.league_settle(wk);
  if exists(select 1 from app_breakaway_social.league_results rr join app_breakaway_social.league_members m on m.id=rr.member_id where m.cohort_id=cid and rr.outcome<>'promoted') then raise exception 'Sparse member failed to advance: %',n;end if;
  delete from app_breakaway_social.league_results where member_id in(select id from app_breakaway_social.league_members where cohort_id=cid);
  delete from app_breakaway_social.league_members where cohort_id=cid;
  delete from app_breakaway_social.league_cohorts where id=cid;
 end loop;
 -- Synthetic zero-XP slots never gain promotion; normal enrollment requires positive XP.
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,2,100) returning id into cid;
 insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp)
 select cid,('60000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,wk,case when i<=6 then 20 else 0 end from generate_series(1,15) i;
 r:=app_breakaway_social.league_view('60000000-0000-0000-0000-000000000001');
 if (r->>'promotionCount')::int<>6 or (r->>'demotionCount')::int<>4 then raise exception 'Zero XP guard lost';end if;
 update app_breakaway_social.league_cohorts set week_start=wk-7 where id=cid;
 update app_breakaway_social.league_members set week_start=wk-7 where cohort_id=cid;
 perform app_breakaway_social.league_settle(wk);
 if exists(select 1 from app_breakaway_social.league_results rr join app_breakaway_social.league_members m on m.id=rr.member_id where m.cohort_id=cid and rr.xp=0 and rr.outcome='promoted') then raise exception 'Zero XP promoted';end if;
end $$;
rollback;
