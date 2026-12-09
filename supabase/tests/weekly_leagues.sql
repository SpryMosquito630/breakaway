-- Disposable DB ONLY. Owner fixture manipulations simulate Monday rollover; all rolled back.
begin;
update app_breakaway_social.league_config set activated_at=now()-interval '1 day';
insert into auth.users(id,email_confirmed_at,is_anonymous)
select ('10000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now(),false from generate_series(1,60) i;
insert into app_breakaway_social.profiles(user_id,name,handle,listed)
select id,'League '||right(id::text,2),'league_'||right(id::text,12),true from auth.users;
-- Reading is never enrollment. Unknown fields, direct writes, private helper calls denied.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.breakaway_social_call('getWeeklyLeague','{}');
 if r->>'status'<>'unranked' or r->>'cohortId' is not null or r->>'tier'<>'1' or r->'history'<>'[]' then raise exception 'Fabricated initial membership/history';end if;
 begin update app_breakaway_social.league_tiers set tier=10;raise exception 'Tier writable';exception when insufficient_privilege then null;end;
 begin perform app_breakaway_social.league_settle(current_date+7);raise exception 'Private settlement callable';exception when insufficient_privilege then null;end;
 begin perform public.breakaway_social_call('getWeeklyLeague','{"tier":10}');raise exception 'Forged tier accepted';exception when raise_exception then if sqlerrm='Forged tier accepted' then raise;end if;end;
end $$;
-- Historical accepted practice cannot enter a cohort.
select public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','old','date',to_char((now()-interval '14 days') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'day',to_char(now()-interval '14 days','YYYY-MM-DD'),'drill','sole','seconds',300))));
do $$ begin if public.breakaway_social_call('getWeeklyLeague','{}')->>'status'<>'unranked' then raise exception 'History enrolled';end if;end $$;
reset role;
-- 18 same-tier current players, each with a newly accepted practice. Exercises actual dispatcher/caps.
do $$ declare i int; uid uuid; r jsonb; e jsonb; begin
 for i in 1..18 loop
  uid:=('10000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid;
  perform set_config('request.jwt.claim.sub',uid::text,true);
  e:=jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','new','date',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'day',to_char(now() at time zone 'UTC','YYYY-MM-DD'),'drill','sole','seconds',300)));
  r:=public.breakaway_social_call('syncPractice',e);
  if (r->>'accepted')::int<>1 then raise exception 'Practice not accepted';end if;
  perform public.breakaway_social_call('syncPractice',e);
 end loop;
 if (select count(*) from app_breakaway_social.league_members)<>18 or (select max(xp) from app_breakaway_social.league_members)<>20 then raise exception 'Enrollment/dedup failed';end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 r:=public.breakaway_social_call('getWeeklyLeague','{}');
 if (r->>'promotionRankEnd')::int<>6 or r->>'demotionRankStart' is not null or (r->>'participantCount')::int<>18 then raise exception 'Bronze bounds';end if;
end $$;
-- Stable ties: explicit identical timestamps and UUID order. Hidden/block rank must not change.
update app_breakaway_social.league_members set joined_at=now(),id=user_id;
update app_breakaway_social.profiles set listed=false where user_id='10000000-0000-0000-0000-000000000002';
insert into app_breakaway_social.blocks values('10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003');
set local role authenticated;
do $$ declare r jsonb; begin
 r:=public.breakaway_social_call('getWeeklyLeague','{}');
 if (r->>'personalRank')::int<>1 or (r->>'participantCount')::int<>18 or jsonb_array_length(r->'items')<>16 or (r->'items'->1->>'rank')::int<>4 then raise exception 'Tie or visibility changed competition';end if;
 if exists(select 1 from jsonb_array_elements(r->'items') x where x->'player'->>'id' in ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003')) then raise exception 'Private profile leaked';end if;
end $$;
reset role;
-- Completed cohort full Silver exercises promotions6/demotions4 and zero score placement.
update app_breakaway_social.league_cohorts set week_start=week_start-7,tier=2;
update app_breakaway_social.league_members set week_start=week_start-7,xp=case when right(user_id::text,2)::integer<=6 then 20 else 0 end;
do $$ declare r jsonb; begin
 r:=public.breakaway_social_call('getWeeklyLeague','{}');
 if (select count(*) from app_breakaway_social.league_results where outcome='promoted')<>6 or (select count(*) from app_breakaway_social.league_results where outcome='demoted')<>4 or (select count(*) from app_breakaway_social.league_results where podium)<>3 then raise exception 'Full settlement wrong';end if;
 if r->>'tier'<>'3' or r->'history'->0->>'outcome'<>'promoted' or r->>'podiumCount'<>'1' then raise exception 'History/tier incorrect';end if;
 perform public.breakaway_social_call('getWeeklyLeague','{}');
 if (select count(*) from app_breakaway_social.league_results)<>18 then raise exception 'Settlement duplicated';end if;
end $$;
-- Partial cohorts n=1..17 and Summit: exact bounds, no overlap, only positive XP promoted.
do $$ declare n int; cid uuid; uid uuid; r jsonb; wk date:=date_trunc('week',now() at time zone 'UTC')::date; begin
 for n in 1..17 loop
  insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,5,n) returning id into cid;
  for i in 1..n loop
   uid:=('10000000-0000-0000-0000-'||lpad((18+i)::text,12,'0'))::uuid;
   insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) values(cid,uid,wk,case when i<=2 then 20 else 0 end);
  end loop;
  perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000019',true);
  r:=public.breakaway_social_call('getWeeklyLeague','{}');
  if (r->>'promotionCount')::int<>(case when n=1 then 0 else least(6,ceil(n/3.0)::int,2,n) end) or r->>'demotionRankStart' is not null then raise exception 'Partial boundary n=%',n;end if;
  update app_breakaway_social.league_cohorts set week_start=wk-7 where id=cid;
  update app_breakaway_social.league_members set week_start=wk-7 where cohort_id=cid;
  -- Avoid unique per-user/week fixture collisions; remove earlier fixtures after assertion.
  perform app_breakaway_social.league_settle(wk);
  if exists(select 1 from app_breakaway_social.league_results rr join app_breakaway_social.league_members m on m.id=rr.member_id where m.cohort_id=cid and (rr.outcome='demoted' or (rr.outcome='promoted' and rr.xp=0) or (n=1 and rr.podium))) then raise exception 'Partial settlement wrong';end if;
  delete from app_breakaway_social.league_results where member_id in(select id from app_breakaway_social.league_members where cohort_id=cid);
  delete from app_breakaway_social.league_members where cohort_id=cid;
  delete from app_breakaway_social.league_cohorts where id=cid;
 end loop;
 insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,10,1) returning id into cid;
 insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) values(cid,'10000000-0000-0000-0000-000000000019',wk,20);
 r:=public.breakaway_social_call('getWeeklyLeague','{}');
 if r->>'promotionRankEnd' is not null then raise exception 'Summit promoted';end if;
 -- Deletion anonymizes membership but retains the slot; no Auth identity in client projection.
 delete from auth.users where id='10000000-0000-0000-0000-000000000002';
 if not exists(select 1 from app_breakaway_social.league_members where id='10000000-0000-0000-0000-000000000002' and user_id is null) then raise exception 'Deleted slot lost';end if;
end $$;
-- Stable IDs: Gold promotes directly to Sapphire, Sapphire demotes directly to Gold.
do $$ declare cid uuid; wk date:=date_trunc('week',now() at time zone 'UTC')::date; level int; begin
 foreach level in array array[3,5] loop
  insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk-14,level,99) returning id into cid;
  insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp,joined_at)
  select cid,('10000000-0000-0000-0000-'||lpad((i+18)::text,12,'0'))::uuid,wk-14,100-i,now()+i*interval '1 second' from generate_series(1,18) i;
  perform app_breakaway_social.league_settle(wk);
  if exists(select 1 from app_breakaway_social.league_results r join app_breakaway_social.league_members m on m.id=r.member_id
   where m.cohort_id=cid and (r.next_tier=4 or (r.outcome='promoted' and r.next_tier<>case level when 3 then 5 else 6 end) or (r.outcome='demoted' and r.next_tier<>case level when 3 then 2 else 3 end))) then raise exception 'Retired tier movement';end if;
  delete from app_breakaway_social.league_results where member_id in(select id from app_breakaway_social.league_members where cohort_id=cid);
  delete from app_breakaway_social.league_members where cohort_id=cid;
  delete from app_breakaway_social.league_cohorts where id=cid;
 end loop;
end $$;
rollback;
