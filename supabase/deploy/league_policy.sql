-- Generated from declarative desired state by tools/db/render-league-policy.py.
-- PREPARED ONLY. Function-only policy upgrade. Never replaces the social dispatcher.
-- Requires preflight_league_policy.sql against the intended project; oversized open
-- cohorts abort atomically for separate review, never shuffled or truncated.
begin;
set local lock_timeout='10s';
select pg_advisory_xact_lock(772412409018::bigint);
lock table app_breakaway_social.league_cohorts,app_breakaway_social.league_members in share row exclusive mode;
do $guard$ begin
 if not exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc)='11ed043a1bb173f8868b03c7a41618f7' and prosecdef and proconfig=array['search_path=""']::text[]) then raise exception 'Unreviewed social dispatcher; no changes applied.';end if;
 if (select count(*) from (select c.id from app_breakaway_social.league_cohorts c join app_breakaway_social.league_members m on m.cohort_id=c.id where c.settled_at is null group by c.id having count(*)>15) oversized)<>0 then raise exception 'Open cohort exceeds 15; review preservation plan before upgrade. No changes applied.';end if;
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results') and c.relrowsecurity)<>5
 or exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results') and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then
  raise exception 'Unreviewed league storage privileges; no changes applied.';
 end if;
 if not exists(select 1 from pg_proc where oid='app_breakaway_social.league_settle(date)'::regprocedure and md5(prosrc) in ('a11027b323ede5854d1db48f78f00be4','b65ce676b328da3350df2ecc54e35d49') and not prosecdef and proconfig=array['search_path=""']::text[]) then raise exception 'Unreviewed league_settle definition or security configuration; no changes applied.';end if;
 if not exists(select 1 from pg_proc where oid='app_breakaway_social.league_credit(uuid,timestamp with time zone,integer)'::regprocedure and md5(prosrc) in ('106ade1705db32224cccd25c5f56ea77','b7717ae526206958d2fa40b1254b6c4d') and not prosecdef and proconfig=array['search_path=""']::text[]) then raise exception 'Unreviewed league_credit definition or security configuration; no changes applied.';end if;
 if not exists(select 1 from pg_proc where oid='app_breakaway_social.league_view(uuid)'::regprocedure and md5(prosrc) in ('6acd075bce8787da2b741cdb5aaf5fca','b164d2dfdd22be7630981fd491644ffd') and not prosecdef and proconfig=array['search_path=""']::text[]) then raise exception 'Unreviewed league_view definition or security configuration; no changes applied.';end if;
end $guard$;
create or replace function app_breakaway_social.league_settle(current_week date) returns void
language plpgsql security invoker set search_path='' as $$
declare c record; r record; total integer; positive integer; promotes integer; demotes integer; next_value integer; change text;
begin
 for c in select * from app_breakaway_social.league_cohorts where week_start<current_week and settled_at is null order by week_start,tier,ordinal for update loop
  select count(*),count(*) filter(where xp>0) into total,positive from app_breakaway_social.league_members where cohort_id=c.id;
  promotes:=case when c.tier<10 then least(case when total=15 then 11 else total end,positive) else 0 end;
  demotes:=case when c.tier>1 and total=15 then 4 else 0 end;
  for r in select m.*,row_number() over(order by xp desc,joined_at,id)::integer standing from app_breakaway_social.league_members m where cohort_id=c.id loop
   change:=case when r.standing<=promotes then 'promoted' when demotes>0 and r.standing>total-demotes then 'demoted' else 'held' end;
   next_value:=case change when 'promoted' then case c.tier when 3 then 5 when 4 then 6 else c.tier+1 end when 'demoted' then case c.tier when 4 then 3 when 5 then 3 else c.tier-1 end else case when c.tier=4 then 5 else c.tier end end;
   insert into app_breakaway_social.league_results values(r.id,r.standing,total,r.xp,next_value,change,total>=2 and r.standing<=3 and r.xp>0);
   if r.user_id is not null then
    insert into app_breakaway_social.league_tiers values(r.user_id,next_value) on conflict(user_id) do update set tier=excluded.tier;
   end if;
  end loop;
  update app_breakaway_social.league_cohorts set settled_at=clock_timestamp() where id=c.id;
 end loop;
end $$;
create or replace function app_breakaway_social.league_credit(uid uuid, occurred timestamptz, amount integer) returns void
language plpgsql security invoker set search_path='' as $$
declare wk date; level integer; chosen uuid; seq integer;
begin
 perform pg_advisory_xact_lock(772412409018::bigint);
 wk:=date_trunc('week',clock_timestamp() at time zone 'UTC')::date;
 if amount<=0 or occurred<(select activated_at from app_breakaway_social.league_config where singleton)
  or (occurred at time zone 'UTC')::date<wk or (occurred at time zone 'UTC')::date>=wk+7
  or not exists(select 1 from app_breakaway_social.profiles where user_id=uid and listed) then return;end if;
 perform app_breakaway_social.league_settle(wk);
 select cohort_id into chosen from app_breakaway_social.league_members where user_id=uid and week_start=wk;
 if chosen is null then
  insert into app_breakaway_social.league_tiers(user_id) values(uid) on conflict do nothing;
  select case when tier=4 then 5 else tier end into level from app_breakaway_social.league_tiers where user_id=uid;
  select c.id into chosen from app_breakaway_social.league_cohorts c where c.week_start=wk and c.tier=level and c.settled_at is null
   and (select count(*) from app_breakaway_social.league_members m where m.cohort_id=c.id)<15 order by ordinal limit 1;
  if chosen is null then
   select coalesce(max(ordinal),0)+1 into seq from app_breakaway_social.league_cohorts where week_start=wk and tier=level;
   insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,level,seq) returning id into chosen;
  end if;
  insert into app_breakaway_social.league_members(cohort_id,user_id,week_start) values(chosen,uid,wk);
 end if;
 update app_breakaway_social.league_members set xp=least(1400,xp+amount) where user_id=uid and week_start=wk;
end $$;
create or replace function app_breakaway_social.league_view(uid uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare wk date; chosen uuid; level integer:=1; total integer:=0; positive integer:=0; promotes integer:=0; demotes integer:=0; own_rank integer; own_xp integer:=0; rows jsonb:='[]'; history jsonb:='[]'; podiums integer;
begin
 perform pg_advisory_xact_lock(772412409018::bigint);
 wk:=date_trunc('week',clock_timestamp() at time zone 'UTC')::date;
 perform app_breakaway_social.league_settle(wk);
 select case when tier=4 then 5 else tier end into level from app_breakaway_social.league_tiers where user_id=uid;
 level:=coalesce(level,1);
 select cohort_id into chosen from app_breakaway_social.league_members where user_id=uid and week_start=wk;
 if chosen is not null then
  select case when tier=4 then 5 else tier end into level from app_breakaway_social.league_cohorts where id=chosen;
  select count(*),count(*) filter(where xp>0) into total,positive from app_breakaway_social.league_members where cohort_id=chosen;
  promotes:=case when level<10 then least(case when total=15 then 11 else total end,positive) else 0 end;
  demotes:=case when level>1 and total=15 then 4 else 0 end;
  with ranked as (select m.*,row_number() over(order by xp desc,joined_at,id)::integer standing from app_breakaway_social.league_members m where cohort_id=chosen)
  select max(standing) filter(where user_id=uid),coalesce(max(xp) filter(where user_id=uid),0),
   coalesce(jsonb_agg(jsonb_build_object('player',app_breakaway_social.player(uid,user_id,false),'xp',xp,'rank',standing,
    'zone',case when standing<=promotes then 'promotion' when demotes>0 and standing>total-demotes then 'demotion' else 'hold' end) order by standing)
    filter(where user_id is not null and app_breakaway_social.visible(uid,user_id)),'[]'::jsonb)
  into own_rank,own_xp,rows from ranked;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('start',to_char(week_start,'YYYY-MM-DD')||'T00:00:00.000Z','end',to_char(week_start+7,'YYYY-MM-DD')||'T00:00:00.000Z',
  'tier',case when tier=4 then 5 else tier end,'rank',rank,'participantCount',participant_count,'xp',xp,'outcome',outcome,'nextTier',case when next_tier=4 then 5 else next_tier end,'podium',podium) order by week_start desc),'[]'::jsonb)
 into history from (select c.week_start,c.tier,r.* from app_breakaway_social.league_results r join app_breakaway_social.league_members m on m.id=r.member_id join app_breakaway_social.league_cohorts c on c.id=m.cohort_id where m.user_id=uid order by c.week_start desc limit 20) h;
 select count(*) into podiums from app_breakaway_social.league_results r join app_breakaway_social.league_members m on m.id=r.member_id where m.user_id=uid and r.podium;
 return jsonb_build_object('status',case when chosen is null then 'unranked' else 'active' end,'tier',level,'start',to_char(wk,'YYYY-MM-DD')||'T00:00:00.000Z','end',to_char(wk+7,'YYYY-MM-DD')||'T00:00:00.000Z',
 'cohortId',chosen,'participantCount',total,'capacity',15,'promotionCount',promotes,'demotionCount',demotes,'promotionRankEnd',nullif(promotes,0),'demotionRankStart',case when demotes>0 then total-demotes+1 else null end,
 'items',rows,'nextCursor',null,'personalRank',own_rank,'personalXp',own_xp,'history',history,'podiumCount',podiums);
end $$;
revoke all on function app_breakaway_social.league_settle(date),app_breakaway_social.league_credit(uuid,timestamptz,integer),app_breakaway_social.league_view(uuid) from public,anon,authenticated;
commit;
