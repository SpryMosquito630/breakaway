-- Reviewed installed definition before zero-training admission.
create or replace function app_breakaway_social.league_view(uid uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare wk date; chosen uuid; level integer:=1; total integer:=0; positive integer:=0; promotes integer:=0; demotes integer:=0; snapshot timestamptz; own_rank integer; own_xp integer:=0; rows jsonb:='[]'; history jsonb:='[]'; podiums integer;
begin
 perform pg_advisory_xact_lock(772412409018::bigint);
 wk:=date_trunc('week',clock_timestamp() at time zone 'UTC')::date;
 perform app_breakaway_social.league_settle(wk);
 select case when tier=4 then 5 else tier end into level from app_breakaway_social.league_tiers where user_id=uid;
 level:=coalesce(level,1);
 select cohort_id into chosen from app_breakaway_social.league_members where user_id=uid and week_start=wk;
 if chosen is not null then
  perform app_breakaway_social.league_fill(chosen);
  snapshot:=clock_timestamp();
  select case when tier=4 then 5 else tier end into level from app_breakaway_social.league_cohorts where id=chosen;
  select count(*),count(*) filter(where xp>0) into total,positive from app_breakaway_social.league_standings(chosen,snapshot);
  promotes:=case when level<10 then least(case when total=15 then 11 else total end,positive) else 0 end;
  demotes:=case when level>1 and total=15 then 4 else 0 end;
  with ranked as (select m.*,row_number() over(order by xp desc,joined_at,competitor_id)::integer standing from app_breakaway_social.league_standings(chosen,snapshot) m)
  select max(standing) filter(where user_id=uid),coalesce(max(xp) filter(where user_id=uid),0),
   coalesce(jsonb_agg(jsonb_build_object('player',case when id is not null then app_breakaway_social.player(uid,user_id,false) else jsonb_build_object('kind','computer','id',competitor_id,'name',name,'handle','','avatarSeed',competitor_id,'listed',false,'followerCount',null,'followingCount',null,'isFollowing',false,'weeklyXp',xp,'achievementCount',null) end,'xp',xp,'rank',standing,
    'zone',case when standing<=promotes then 'promotion' when demotes>0 and standing>total-demotes then 'demotion' else 'hold' end) order by standing)
    filter(where id is null or (user_id is not null and app_breakaway_social.visible(uid,user_id))),'[]'::jsonb)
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
