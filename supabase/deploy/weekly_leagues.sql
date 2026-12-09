-- Generated from supabase/schemas/{social,weekly_leagues}.sql by tools/db/render-weekly-leagues.py.
-- Additive existing-social upgrade; retries preserve feature activation and all account/training data.
begin;
select pg_advisory_xact_lock(772412409018::bigint);
do $guard$ begin
 if md5(pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure)) not in ('f471929603d0562a6f40c68f536c9f37','3388e36606cde19de45af9ba23725035') then
  raise exception 'Existing social dispatcher differs from reviewed baseline; no changes applied.';
 end if;
end $guard$;
-- Stable active tier IDs: 1,2,3,5,6,7,8,9,10. Retired ID 4 is historical only.
-- Real weekly cohorts. Depends on social.sql; never expose this private schema in Data API.
create table if not exists app_breakaway_social.league_config (
 singleton boolean primary key default true check(singleton),
 activated_at timestamptz not null default clock_timestamp()
);
insert into app_breakaway_social.league_config(singleton) values(true) on conflict(singleton) do nothing;
create table if not exists app_breakaway_social.league_tiers (
 user_id uuid primary key references auth.users on delete cascade,
 tier integer not null default 1 check(tier between 1 and 10)
);
create table if not exists app_breakaway_social.league_cohorts (
 id uuid primary key default gen_random_uuid(),
 week_start date not null,
 tier integer not null check(tier between 1 and 10),
 ordinal integer not null,
 settled_at timestamptz,
 unique(week_start,tier,ordinal)
);
create index if not exists breakaway_league_open_cohorts on app_breakaway_social.league_cohorts(week_start,tier,ordinal) where settled_at is null;
create table if not exists app_breakaway_social.league_members (
 id uuid primary key default gen_random_uuid(),
 cohort_id uuid not null references app_breakaway_social.league_cohorts,
 user_id uuid references auth.users on delete set null,
 week_start date not null,
 joined_at timestamptz not null default clock_timestamp(),
 xp integer not null default 0 check(xp between 0 and 1400),
 unique(user_id,week_start)
);
create index if not exists breakaway_league_members_cohort on app_breakaway_social.league_members(cohort_id);
create table if not exists app_breakaway_social.league_results (
 member_id uuid primary key references app_breakaway_social.league_members,
 rank integer not null check(rank between 1 and 18),
 participant_count integer not null check(participant_count between 1 and 18),
 xp integer not null check(xp between 0 and 1400),
 next_tier integer not null check(next_tier between 1 and 10),
 outcome text not null check(outcome in ('promoted','held','demoted')),
 podium boolean not null
);
alter table app_breakaway_social.league_config enable row level security;
alter table app_breakaway_social.league_tiers enable row level security;
alter table app_breakaway_social.league_cohorts enable row level security;
alter table app_breakaway_social.league_members enable row level security;
alter table app_breakaway_social.league_results enable row level security;
revoke all on app_breakaway_social.league_config,app_breakaway_social.league_tiers,app_breakaway_social.league_cohorts,app_breakaway_social.league_members,app_breakaway_social.league_results from public,anon,authenticated;

-- Caller must hold the league advisory lock. Private helpers never accept client input directly.
create or replace function app_breakaway_social.league_settle(current_week date) returns void
language plpgsql security invoker set search_path='' as $$
declare c record; r record; total integer; positive integer; promotes integer; demotes integer; next_value integer; change text;
begin
 for c in select * from app_breakaway_social.league_cohorts where week_start<current_week and settled_at is null order by week_start,tier,ordinal for update loop
  select count(*),count(*) filter(where xp>0) into total,positive from app_breakaway_social.league_members where cohort_id=c.id;
  promotes:=case when c.tier<10 and total>=2 then least(6,ceil(total/3.0)::integer,positive) else 0 end;
  demotes:=case when c.tier>1 and total=18 then 4 else 0 end;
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
   and (select count(*) from app_breakaway_social.league_members m where m.cohort_id=c.id)<18 order by ordinal limit 1;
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
  promotes:=case when level<10 and total>=2 then least(6,ceil(total/3.0)::integer,positive) else 0 end;
  demotes:=case when level>1 and total=18 then 4 else 0 end;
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
 'cohortId',chosen,'participantCount',total,'capacity',18,'promotionCount',promotes,'demotionCount',demotes,'promotionRankEnd',nullif(promotes,0),'demotionRankStart',case when demotes>0 then total-demotes+1 else null end,
 'items',rows,'nextCursor',null,'personalRank',own_rank,'personalXp',own_xp,'history',history,'podiumCount',podiums);
end $$;
revoke all on function app_breakaway_social.league_settle(date),app_breakaway_social.league_credit(uuid,timestamptz,integer),app_breakaway_social.league_view(uuid) from public,anon,authenticated;

create or replace function app_breakaway_social.dispatch(action text,body jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); target uuid; n integer:=20; cur jsonb; q text; result jsonb; rows jsonb;
 wk date:=date_trunc('week',now() at time zone 'UTC')::date;
 ev jsonb; eid text; dt timestamptz; ld date; sec integer; drill_id text; old app_breakaway_social.practice_events%rowtype;
 accepted integer:=0; conflicts integer:=0; old_xp integer; new_xp integer; listed_value boolean; alias_value text; handle_value text; position_value text;
 request_count integer;
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) then
  raise exception 'Sign in with a confirmed email account.' using errcode='42501';
 end if;
 if jsonb_typeof(body) is distinct from 'object' or octet_length(body::text)>131072 then raise exception 'Invalid request.'; end if;
 if body ?| array['uid','user_id','userId','follower_id','reporter_id'] then raise exception 'Identity comes from your signed-in account.' using errcode='42501'; end if;
 insert into app_breakaway_social.request_limits(user_id,minute,requests) values(uid,date_trunc('minute',now()),1)
 on conflict(user_id,minute) do update set requests=least(120,app_breakaway_social.request_limits.requests+1)
 returning requests into request_count;
 if request_count>=120 then raise exception 'Too many requests. Try again in a minute.'; end if;
 delete from app_breakaway_social.request_limits where user_id=uid and minute<date_trunc('minute',now())-interval '1 minute';
 if body ? 'limit' then
  if jsonb_typeof(body->'limit')<>'number' or (body->>'limit') !~ '^[0-9]{1,2}$' then raise exception 'Invalid page size.';end if;
  n:=(body->>'limit')::integer;
 end if;
 if n<1 or n>50 then raise exception 'Page size must be between 1 and 50.';end if;
 if body->>'cursor' is not null then
  begin
   if length(body->>'cursor')>2048 then raise exception 'Invalid cursor';end if;
   cur:=convert_from(decode(body->>'cursor','base64'),'UTF8')::jsonb;
   if jsonb_typeof(cur)<>'object' then raise exception 'Invalid cursor';end if;
  exception when others then raise exception 'Invalid page cursor.';end;
 end if;
 if body->>'id' is not null then
  if (body->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'Invalid player ID.';end if;
  target:=(body->>'id')::uuid;
 else target:=uid;end if;

 if action='savePublicProfile' then
  perform u.id from auth.users u where u.id=uid for update;
  if body - array['name','handle','position','listed'] <> '{}'::jsonb then raise exception 'Unexpected profile fields.';end if;
  if jsonb_typeof(body->'name') is distinct from 'string' or jsonb_typeof(body->'handle') is distinct from 'string' or jsonb_typeof(body->'listed') is distinct from 'boolean' or (body ? 'position' and jsonb_typeof(body->'position') is distinct from 'string') then raise exception 'Choose a display name, handle and directory preference.';end if;
  alias_value:=trim(body->>'name');handle_value:=lower(trim(body->>'handle'));position_value:=trim(coalesce(body->>'position',''));listed_value:=(body->>'listed')::boolean;
  if length(alias_value) not between 1 and 32 or handle_value !~ '^[a-z0-9_]{3,24}$' or length(position_value)>40 then raise exception 'Invalid public player details.';end if;
  insert into app_breakaway_social.profiles(user_id,name,handle,position,listed) values(uid,alias_value,handle_value,position_value,listed_value)
  on conflict(user_id) do update set name=excluded.name,handle=excluded.handle,position=excluded.position,listed=excluded.listed;
  return app_breakaway_social.player(uid,uid,true);
 elsif action='getWeeklyLeague' then
  if body <> '{}'::jsonb then raise exception 'Unexpected league fields.';end if;
  return app_breakaway_social.league_view(uid);
 elsif action='getPlayer' then return app_breakaway_social.player(uid,target,true);
 elsif action in ('setFollowing','blockPlayer','unblockPlayer') then
  if target=uid then raise exception 'Choose another player.';end if;
  -- Stable account lock order serializes follow/block races without deadlocks.
  perform u.id from auth.users u where u.id in (uid,target) order by u.id for update;
  if action='setFollowing' then
   if jsonb_typeof(body->'desired') is distinct from 'boolean' then raise exception 'Invalid follow preference.';end if;
   if (body->>'desired')::boolean then
    if not exists(select 1 from app_breakaway_social.profiles p where p.user_id=uid and p.listed)
     or not exists(select 1 from app_breakaway_social.profiles p where p.user_id=target and p.listed)
     or app_breakaway_social.blocked(uid,target) then raise exception 'This player is unavailable.' using errcode='42501';end if;
    insert into app_breakaway_social.follows values(uid,target) on conflict do nothing;
   else delete from app_breakaway_social.follows where follower_id=uid and followed_id=target;end if;
   return app_breakaway_social.player(uid,target,true);
  elsif action='blockPlayer' then
   insert into app_breakaway_social.blocks values(uid,target) on conflict do nothing;
   delete from app_breakaway_social.follows where (follower_id=uid and followed_id=target) or (follower_id=target and followed_id=uid);
  else delete from app_breakaway_social.blocks where user_id=uid and blocked_id=target;end if;
  return jsonb_build_object('ok',true);
 elsif action='getBlocked' then
  with page as (select b.blocked_id,p.name,p.handle,p.position,coalesce(p.listed,false) listed from app_breakaway_social.blocks b left join app_breakaway_social.profiles p on p.user_id=b.blocked_id where b.user_id=uid and (cur is null or b.blocked_id>(cur->>'id')::uuid) order by b.blocked_id limit n+1)
  select coalesce(jsonb_agg(jsonb_build_object('kind','real','id',blocked_id,'name',case when listed then name else 'Hidden player' end,'handle',case when listed then handle else '' end,'position',case when listed then position else '' end,'avatarSeed',blocked_id,'listed',listed,'weeklyXp',0,'achievementCount',null,'followerCount',null,'followingCount',null,'isFollowing',false) order by blocked_id),'[]'::jsonb) into rows from page;
  return jsonb_build_object('items',coalesce((select jsonb_agg(value order by ordinality) from jsonb_array_elements(rows) with ordinality where ordinality<=n),'[]'::jsonb),'nextCursor',case when jsonb_array_length(rows)>n then encode(convert_to(jsonb_build_object('id',rows->(n-1)->>'id')::text,'UTF8'),'base64') else null end);
 elsif action in ('searchPlayers','getFollowing','getFollowers','getWeeklyLeaderboard') then
  if action='getWeeklyLeaderboard' and coalesce(body->>'scope','global') not in ('global','following') then raise exception 'Invalid leaderboard scope.';end if;
  q:=lower(trim(coalesce(body->>'query','')));
  if length(q)>64 then raise exception 'Search is too long.';end if;
  with candidates as (
   select p.*, coalesce((select sum(d.xp) from app_breakaway_social.daily_xp d where d.user_id=p.user_id and d.utc_day>=wk and d.utc_day<wk+7),0)::bigint xp
   from app_breakaway_social.profiles p where p.listed and not app_breakaway_social.blocked(uid,p.user_id)
    and (action<>'searchPlayers' or starts_with(lower(p.name),q) or starts_with(p.handle,q))
    and (action<>'getFollowing' or (app_breakaway_social.visible(uid,target) and exists(select 1 from app_breakaway_social.follows f where f.follower_id=target and f.followed_id=p.user_id)))
    and (action<>'getFollowers' or (app_breakaway_social.visible(uid,target) and exists(select 1 from app_breakaway_social.follows f where f.followed_id=target and f.follower_id=p.user_id)))
    and (action<>'getWeeklyLeaderboard' or coalesce(body->>'scope','global')='global' or p.user_id=uid or exists(select 1 from app_breakaway_social.follows f where f.follower_id=uid and f.followed_id=p.user_id))
  ), ranked as (
   select c.*,row_number() over(order by case when action='getWeeklyLeaderboard' then -xp else 0 end,case when action<>'getWeeklyLeaderboard' then lower(name) else '' end,user_id) rank from candidates c
  ), paged as (
   select * from ranked where cur is null or (action='getWeeklyLeaderboard' and (xp<(cur->>'xp')::bigint or (xp=(cur->>'xp')::bigint and user_id>(cur->>'id')::uuid)))
    or (action<>'getWeeklyLeaderboard' and (lower(name),user_id)>((cur->>'name'),(cur->>'id')::uuid))
   order by rank limit n+1
  ) select coalesce(jsonb_agg(jsonb_build_object('player',app_breakaway_social.player(uid,user_id,false),'xp',xp,'rank',rank,'cursor',jsonb_build_object('xp',xp,'id',user_id,'name',lower(name))) order by rank),'[]'::jsonb) into rows from paged;
  result:=jsonb_build_object('items',coalesce((select jsonb_agg(case when action='getWeeklyLeaderboard' then value-'cursor' else value->'player' end order by ordinality) from jsonb_array_elements(rows) with ordinality where ordinality<=n),'[]'::jsonb),
   'nextCursor',case when jsonb_array_length(rows)>n then encode(convert_to((rows->(n-1)->'cursor')::text,'UTF8'),'base64') else null end);
  if action='getWeeklyLeaderboard' then result:=result||jsonb_build_object('start',to_char(wk,'YYYY-MM-DD')||'T00:00:00.000Z','end',to_char(wk+7,'YYYY-MM-DD')||'T00:00:00.000Z');end if;
  return result;
 elsif action='syncPractice' then
  if body - array['events'] <> '{}'::jsonb or jsonb_typeof(body->'events') is distinct from 'array' or jsonb_array_length(body->'events')>200 then raise exception 'Send at most 200 practice records.';end if;
  -- A per-account row lock protects deduplication and all UTC-day caps, including concurrent devices.
  perform u.id from auth.users u where u.id=uid for update;
  for ev in select value from jsonb_array_elements(body->'events') loop
   if ev - array['id','date','day','drill','seconds'] <> '{}'::jsonb or jsonb_typeof(ev->'id') is distinct from 'string' or jsonb_typeof(ev->'date') is distinct from 'string' or jsonb_typeof(ev->'day') is distinct from 'string' or jsonb_typeof(ev->'drill') is distinct from 'string' or jsonb_typeof(ev->'seconds') is distinct from 'number' then raise exception 'Invalid practice record.';end if;
   eid:=ev->>'id';drill_id:=trim(ev->>'drill');
   if length(eid) not between 1 and 512 or length(drill_id) not between 1 and 128 or (ev->>'seconds') !~ '^[0-9]{2,5}$' or (ev->>'date') !~ '(Z|[+-][0-9]{2}:[0-9]{2})$' or (ev->>'day') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Invalid practice record.';end if;
   dt:=(ev->>'date')::timestamptz;ld:=(ev->>'day')::date;sec:=(ev->>'seconds')::integer;
   if dt>now() or dt<'2020-01-01'::timestamptz or sec not between 30 and 21600 or abs(ld-(dt at time zone 'UTC')::date)>1 then raise exception 'Practice date or duration is out of range.';end if;
   select * into old from app_breakaway_social.practice_events where user_id=uid and event_id=eid;
   if found then
    if old.occurred_at<>dt or old.drill<>drill_id or old.seconds<>sec then conflicts:=conflicts+1;end if;
    continue;
   end if;
   insert into app_breakaway_social.practice_events values(uid,eid,dt,ld,drill_id,sec);
   select coalesce((select xp from app_breakaway_social.daily_xp where user_id=uid and utc_day=(dt at time zone 'UTC')::date),0) into old_xp;
   insert into app_breakaway_social.daily_xp values(uid,(dt at time zone 'UTC')::date,least(200,10+(sec/60)*2))
   on conflict(user_id,utc_day) do update set xp=least(200,app_breakaway_social.daily_xp.xp+excluded.xp) returning xp into new_xp;
   perform app_breakaway_social.league_credit(uid,dt,new_xp-old_xp);
   accepted:=accepted+1;
  end loop;
  return jsonb_build_object('accepted',accepted,'conflicts',conflicts,'weeklyXp',coalesce((select sum(xp) from app_breakaway_social.daily_xp where user_id=uid and utc_day>=wk and utc_day<wk+7),0));
 elsif action='listAchievements' then
  if target<>uid then raise exception 'Achievements are private.' using errcode='42501';end if;
  -- Accepted event evidence persists across devices/restores; clients cannot rewrite or delete it.
  with firsts as (select *,
   row_number() over(partition by local_day order by occurred_at,event_id) day_first,
   row_number() over(partition by drill order by occurred_at,event_id) drill_first
   from app_breakaway_social.practice_events where user_id=uid),
  progress as (select *,row_number() over(order by occurred_at,event_id) drills,
   sum(seconds) over(order by occurred_at,event_id)/60 minutes,
   sum(case when day_first=1 then 1 else 0 end) over(order by occurred_at,event_id) days,
   sum(case when drill_first=1 then 1 else 0 end) over(order by occurred_at,event_id) variety from firsts),
  targets(kind,target) as (values ('drills',1),('drills',10),('drills',25),('drills',50),('drills',100),('drills',250),('days',1),('days',3),('days',7),('days',14),('days',30),('days',60),('minutes',5),('minutes',30),('minutes',60),('minutes',180),('minutes',600),('minutes',1200),('variety',1),('variety',3),('variety',5),('variety',10),('variety',15),('variety',25))
  select jsonb_agg(jsonb_build_object('id',t.kind||':'||t.target,'kind',t.kind,'target',t.target,
   'value',coalesce((select max(case t.kind when 'drills' then p.drills when 'days' then p.days when 'minutes' then p.minutes else p.variety end) from progress p),0),
   'earnedAt',(select min(p.occurred_at) from progress p where case t.kind when 'drills' then p.drills when 'days' then p.days when 'minutes' then p.minutes else p.variety end>=t.target))) into result from targets t;
  return result;
 end if;
 raise exception 'Unknown social action.';
end $$;

revoke all on function app_breakaway_social.dispatch(text,jsonb) from public,anon;
grant execute on function app_breakaway_social.dispatch(text,jsonb) to authenticated;
commit;
