-- Ordered extension: apply AFTER weekly_leagues.sql. No Auth/profile/practice writes.
-- Computer opponents are private league participants, never real social accounts.
create table if not exists app_breakaway_social.league_computers (
 cohort_id uuid not null references app_breakaway_social.league_cohorts on delete cascade,
 slot integer not null check(slot between 1 and 14),
 name text not null,
 weekly_xp integer not null check(weekly_xp between 20 and 980),
 primary key(cohort_id,slot)
);
alter table app_breakaway_social.league_computers enable row level security;
revoke all on app_breakaway_social.league_computers from public,anon,authenticated;

-- All callers already hold the global league advisory lock. Count every real slot,
-- including hidden, blocked and deleted identities. A newcomer removes only a computer.
-- Name permutations guarantee unique generated names within each cohort.
create or replace function app_breakaway_social.league_fill(chosen uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare real_count integer; seed integer; ceiling integer; level integer;
begin
 select tier into level from app_breakaway_social.league_cohorts where id=chosen and settled_at is null
  and week_start=date_trunc('week',clock_timestamp() at time zone 'UTC')::date;
 if not found then return;end if;
 ceiling:=260+90*(case when level>=5 then level-1 else level end-1);
 select count(*) into real_count from app_breakaway_social.league_members where cohort_id=chosen;
 if real_count<1 or real_count>15 then return;end if;
 seed:=('x'||substr(md5(chosen::text),1,7))::bit(28)::integer;
 delete from app_breakaway_social.league_computers where cohort_id=chosen and slot>15-real_count;
 insert into app_breakaway_social.league_computers(cohort_id,slot,name,weekly_xp)
 select chosen,i,
  (array['Alex','Jordan','Casey','Morgan','Taylor','Riley','Jamie','Avery','Cameron','Quinn','Sam','Drew','Reese','Robin','Charlie','Skyler'])[(seed+i*7)%16+1]||' '||
  (array['Rivera','Chen','Patel','Brooks','Silva','Martin','Reed','Park','Santos','Hayes','Kim','Bennett','Cruz','Ellis','Taylor','Reyes'])[(seed/16+i*5)%16+1],
  20+((seed+i*5)%14)*(ceiling-20)/13
 from generate_series(1,15-real_count) i on conflict(cohort_id,slot) do nothing;
end $$;

-- One authoritative score function for live views and final settlement. Opponents
-- follow fixed tier-scaled weekly targets (Bronze 20–260, Summit 20–980).
-- Scores advance hourly from UTC Monday and freeze at the end of the week.
-- Real entries win XP ties against computers; real-vs-real ordering is unchanged.
create or replace function app_breakaway_social.league_standings(chosen uuid, as_of timestamptz)
returns table(id uuid,competitor_id text,user_id uuid,xp integer,joined_at timestamptz,name text)
language sql stable security invoker set search_path='' as $$
 select m.id,m.id::text,m.user_id,m.xp,m.joined_at,null::text
 from app_breakaway_social.league_members m where m.cohort_id=chosen
 union all
 select null::uuid,'league-computer:'||b.cohort_id::text||':'||b.slot,null::uuid,
  floor(floor(greatest(0,least(168,extract(epoch from (as_of-(c.week_start::timestamp at time zone 'UTC')))/3600)))*b.weekly_xp/168)::integer,
  'infinity'::timestamptz,b.name
 from app_breakaway_social.league_computers b join app_breakaway_social.league_cohorts c on c.id=b.cohort_id where b.cohort_id=chosen
$$;
revoke all on function app_breakaway_social.league_fill(uuid),app_breakaway_social.league_standings(uuid,timestamptz) from public,anon,authenticated;

create or replace function app_breakaway_social.league_settle(current_week date) returns void
language plpgsql security invoker set search_path='' as $$
declare c record; r record; total integer; positive integer; promotes integer; demotes integer; next_value integer; change text;
begin
 for c in select * from app_breakaway_social.league_cohorts where week_start<current_week and settled_at is null order by week_start,tier,ordinal for update loop
  select count(*),count(*) filter(where xp>0) into total,positive from app_breakaway_social.league_standings(c.id,(c.week_start+7)::timestamp at time zone 'UTC');
  promotes:=case when c.tier<10 then least(case when total=15 then 11 else total end,positive) else 0 end;
  demotes:=case when c.tier>1 and total=15 then 4 else 0 end;
  for r in select * from (select m.*,row_number() over(order by xp desc,joined_at,competitor_id)::integer standing from app_breakaway_social.league_standings(c.id,(c.week_start+7)::timestamp at time zone 'UTC') m) ranked where id is not null loop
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

-- Credits only newly accepted current-week practice, after its existing daily XP cap.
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
 perform app_breakaway_social.league_fill(chosen);
 update app_breakaway_social.league_members set xp=least(1400,xp+amount) where user_id=uid and week_start=wk;
end $$;

create or replace function app_breakaway_social.league_view(uid uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare wk date; chosen uuid; seq integer; level integer:=1; total integer:=0; positive integer:=0; promotes integer:=0; demotes integer:=0; snapshot timestamptz; own_rank integer; own_xp integer:=0; rows jsonb:='[]'; history jsonb:='[]'; podiums integer;
begin
 perform pg_advisory_xact_lock(772412409018::bigint);
 wk:=date_trunc('week',clock_timestamp() at time zone 'UTC')::date;
 perform app_breakaway_social.league_settle(wk);
 select case when tier=4 then 5 else tier end into level from app_breakaway_social.league_tiers where user_id=uid;
 level:=coalesce(level,1);
 select cohort_id into chosen from app_breakaway_social.league_members where user_id=uid and week_start=wk;
 -- Opening the official league enrolls an opted-in player at zero earned XP.
 -- The existing dispatcher verifies the account; private profile opt-in is still required.
 if chosen is null and exists(select 1 from app_breakaway_social.profiles where user_id=uid and listed) then
  insert into app_breakaway_social.league_tiers(user_id) values(uid) on conflict do nothing;
  select c.id into chosen from app_breakaway_social.league_cohorts c where c.week_start=wk and c.tier=level and c.settled_at is null
   and (select count(*) from app_breakaway_social.league_members m where m.cohort_id=c.id)<15 order by ordinal limit 1;
  if chosen is null then
   select coalesce(max(ordinal),0)+1 into seq from app_breakaway_social.league_cohorts where week_start=wk and tier=level;
   insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,level,seq) returning id into chosen;
  end if;
  insert into app_breakaway_social.league_members(cohort_id,user_id,week_start) values(chosen,uid,wk);
 end if;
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
revoke all on function app_breakaway_social.league_settle(date),app_breakaway_social.league_credit(uuid,timestamptz,integer),app_breakaway_social.league_view(uuid) from public,anon,authenticated;
