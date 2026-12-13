-- Generated from declarative desired state by tools/db/render-player-progress.py.
-- PREPARED ONLY. Review access-model expansion before applying to the intended project.
begin;
set local lock_timeout='10s';
do $guard$ begin
 if not exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure
  and md5(prosrc) in ('e0151e0053081fd3f287c91eb5771d31','11ed043a1bb173f8868b03c7a41618f7') and prosecdef and proconfig=array['search_path=""']::text[]) then
  raise exception 'Unreviewed social dispatcher; no changes applied.';
 end if;
 if to_regclass('app_breakaway_social.progress_publications') is not null then
  if not exists(select 1 from pg_class where oid='app_breakaway_social.progress_publications'::regclass and relrowsecurity)
   or has_table_privilege('anon','app_breakaway_social.progress_publications','SELECT,INSERT,UPDATE,DELETE')
   or has_table_privilege('authenticated','app_breakaway_social.progress_publications','SELECT,INSERT,UPDATE,DELETE') then
   raise exception 'Unreviewed progress storage privileges; no changes applied.';
  end if;
 end if;
 if to_regprocedure('app_breakaway_social.progress_track_levels()') is not null and not exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.progress_track_levels()') and md5(prosrc)='1f624231b6a37ddbe1ea35fcf8d80745' and not prosecdef and proconfig=array['search_path=""']::text[]) then
  raise exception 'Unreviewed progress_track_levels helper; no changes applied.';
 end if;
 if to_regprocedure('app_breakaway_social.publish_progress(uuid,jsonb)') is not null and not exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.publish_progress(uuid,jsonb)') and md5(prosrc)='58c9515f88040501a2f0441ccd7e8ec2' and not prosecdef and proconfig=array['search_path=""']::text[]) then
  raise exception 'Unreviewed publish_progress helper; no changes applied.';
 end if;
 if to_regprocedure('app_breakaway_social.player_progress(uuid,uuid)') is not null and not exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.player_progress(uuid,uuid)') and md5(prosrc)='c41d027d04b52da3c5c75752b31c5725' and not prosecdef and proconfig=array['search_path=""']::text[]) then
  raise exception 'Unreviewed player_progress helper; no changes applied.';
 end if;
end $guard$;
-- Desired state: private owner-published DISPLAY summaries. Never competitive authority.
-- Apply after social.sql and weekly_leagues.sql. No raw training or assessment evidence.
create table if not exists app_breakaway_social.progress_publications (
 user_id uuid primary key references auth.users on delete cascade,
 revision bigint not null check(revision between 1 and 9007199254740991),
 summary jsonb not null check(jsonb_typeof(summary)='object')
);
alter table app_breakaway_social.progress_publications enable row level security;
revoke all on app_breakaway_social.progress_publications from public,anon,authenticated;

-- Generated canonical registry; tools/db/render-player-progress.py checks it for drift.
create or replace function app_breakaway_social.progress_track_levels() returns jsonb
language sql immutable security invoker set search_path='' as $$
 select '{"showing-up":6,"on-a-roll":6,"plan-keeper":6,"long-game":6,"drill-finisher":6,"session-finisher":6,"time-on-ball":6,"explorer":6,"both-feet":6,"focused":6,"benchmark":6,"personal-best":6,"film-student":6,"reflective-player":6,"first-connection":1,"training-partner":1,"role-safe-hands":6,"role-keeper-footwork":6,"role-distribution":6,"role-shot-stopping":6,"role-one-on-one-defending":6,"role-reading-play":6,"role-defensive-footwork":6,"role-playing-out":6,"role-recovery-movement":6,"role-delivery":6,"role-winning-it-back":6,"role-first-touch":6,"role-passing":6,"role-turning-away":6,"role-turning":6,"role-ball-carrying":6,"role-creating-chances":6,"role-beating-player":6,"role-finishing":6,"role-close-control":6,"role-one-on-one-moves":6,"role-attacking-movement":6,"role-two-foot-finishing":6}'::jsonb;
$$;

create or replace function app_breakaway_social.publish_progress(uid uuid,body jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare s jsonb; a jsonb; c jsonb; skill jsonb; expected bigint; previous app_breakaway_social.progress_publications%rowtype; clean jsonb; earned jsonb; count_tested integer:=0; rating_sum integer:=0; ids text[]:=array['pace','shooting','passing','dribbling','defending','physical']; i integer; limits jsonb:=app_breakaway_social.progress_track_levels();
begin
 if uid is distinct from auth.uid() then raise exception 'Identity comes from your signed-in account.' using errcode='42501';end if;
 if body - array['baseRevision','summary'] <> '{}'::jsonb or jsonb_typeof(body->'baseRevision') is distinct from 'number' or (body->>'baseRevision') !~ '^[0-9]{1,16}$' then raise exception 'Invalid progress revision.';end if;
 expected:=(body->>'baseRevision')::bigint;
 if expected>9007199254740991 then raise exception 'Invalid progress revision.';end if;
 s:=body->'summary';
 if jsonb_typeof(s) is distinct from 'object' or s - array['totalXp','currentStreak','earnedAchievements','streakExpiresAt','playerCard'] <> '{}'::jsonb then raise exception 'Invalid progress summary.';end if;
 if jsonb_typeof(s->'totalXp') is distinct from 'number' or (s->>'totalXp') !~ '^[0-9]{1,10}$' or (s->>'totalXp')::bigint>1000000000
  or jsonb_typeof(s->'currentStreak') is distinct from 'number' or (s->>'currentStreak') !~ '^[0-9]{1,5}$' or (s->>'currentStreak')::integer>36600
  or jsonb_typeof(s->'streakExpiresAt') is distinct from 'number' or (s->>'streakExpiresAt') !~ '^[0-9]{13}$'
  or (s->>'streakExpiresAt')::bigint<=extract(epoch from clock_timestamp())*1000
  or (s->>'streakExpiresAt')::bigint>extract(epoch from clock_timestamp()+interval '26 hours')*1000
  or jsonb_typeof(s->'earnedAchievements') is distinct from 'array' or jsonb_array_length(s->'earnedAchievements')>39 then raise exception 'Invalid progress values.';end if;
 for a in select value from jsonb_array_elements(s->'earnedAchievements') loop
  if jsonb_typeof(a) is distinct from 'object' or a - array['trackId','level'] <> '{}'::jsonb or jsonb_typeof(a->'trackId') is distinct from 'string' or not limits ? (a->>'trackId') or jsonb_typeof(a->'level') is distinct from 'number' or (a->>'level') !~ '^[1-6]$' or (a->>'level')::integer>(limits->>(a->>'trackId'))::integer then raise exception 'Invalid earned achievement.';end if;
 end loop;
 if (select count(distinct value->>'trackId') from jsonb_array_elements(s->'earnedAchievements'))<>jsonb_array_length(s->'earnedAchievements') then raise exception 'Duplicate achievement track.';end if;
 select coalesce(jsonb_agg(value order by value->>'trackId'),'[]'::jsonb) into earned from jsonb_array_elements(s->'earnedAchievements');
 c:=s->'playerCard';
 if jsonb_typeof(c) is distinct from 'object' or c - array['overall','tested','starting','skills'] <> '{}'::jsonb or jsonb_typeof(c->'skills') is distinct from 'array' or jsonb_array_length(c->'skills')<>6 or jsonb_typeof(c->'overall') is distinct from 'number' or (c->>'overall') !~ '^[0-9]{1,3}$' or jsonb_typeof(c->'tested') is distinct from 'number' or (c->>'tested') !~ '^[0-6]$' or jsonb_typeof(c->'starting') is distinct from 'boolean' then raise exception 'Invalid player card.';end if;
 for i in 0..5 loop
  skill:=c->'skills'->i;
  if jsonb_typeof(skill) is distinct from 'object' or skill - array['id','rating','starting'] <> '{}'::jsonb or skill->>'id' is distinct from ids[i+1] or jsonb_typeof(skill->'rating') is distinct from 'number' or (skill->>'rating') !~ '^[0-9]{1,3}$' or (skill->>'rating')::integer>100 or jsonb_typeof(skill->'starting') is distinct from 'boolean' or ((skill->>'starting')::boolean and (skill->>'rating')::integer<>50) then raise exception 'Invalid player card skill.';end if;
  rating_sum:=rating_sum+(skill->>'rating')::integer;
  if not (skill->>'starting')::boolean then count_tested:=count_tested+1;end if;
 end loop;
 if (c->>'overall')::integer<>round(rating_sum/6.0)::integer or (c->>'tested')::integer<>count_tested or (c->>'starting')::boolean<>(count_tested<6) then raise exception 'Inconsistent player card.';end if;
 clean:=jsonb_build_object('totalXp',(s->>'totalXp')::bigint,'currentStreak',(s->>'currentStreak')::integer,'earnedAchievements',earned,'streakExpiresAt',(s->>'streakExpiresAt')::bigint,'playerCard',c);
 -- Serialize publication, follow/listing changes and practice for the owner only.
 perform u.id from auth.users u where u.id=uid for update;
 if not exists(select 1 from app_breakaway_social.profiles where user_id=uid and listed) then raise exception 'List your player profile before sharing progress.' using errcode='42501';end if;
 select * into previous from app_breakaway_social.progress_publications where user_id=uid;
 -- New devices and older restores cannot retract lifetime display evidence.
 -- Only reported levels are retained; this does not award new levels or competition XP.
 if previous.summary is not null then
  select coalesce(jsonb_agg(jsonb_build_object('trackId',track_id,'level',level) order by track_id),'[]'::jsonb) into earned
  from (select value->>'trackId' track_id,max((value->>'level')::integer) level
   from jsonb_array_elements((previous.summary->'earnedAchievements')||earned) group by value->>'trackId') retained;
  clean:=jsonb_set(jsonb_set(clean,'{earnedAchievements}',earned),'{totalXp}',to_jsonb(greatest((previous.summary->>'totalXp')::bigint,(clean->>'totalXp')::bigint)));
 end if;
 if previous.summary=clean then return jsonb_build_object('revision',previous.revision,'status','unchanged');end if;
 if coalesce(previous.revision,0)<>expected then return jsonb_build_object('revision',coalesce(previous.revision,0),'status','conflict');end if;
 insert into app_breakaway_social.progress_publications values(uid,expected+1,clean) on conflict(user_id) do update set revision=excluded.revision,summary=excluded.summary;
 return jsonb_build_object('revision',expected+1,'status','saved');
end $$;

create or replace function app_breakaway_social.player_progress(viewer uuid,target uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare s jsonb;
begin
 if not app_breakaway_social.visible(viewer,target) then return null;end if;
 select summary into s from app_breakaway_social.progress_publications where user_id=target;
 return jsonb_build_object(
  'totalXp',s->'totalXp',
  'currentStreak',case when (s->>'streakExpiresAt')::bigint>extract(epoch from now())*1000 then s->'currentStreak' else null end,
  'currentLeagueTier',(select case when tier=4 then 5 else tier end from app_breakaway_social.league_tiers where user_id=target),
  'topThreeFinishes',(select count(*) from app_breakaway_social.league_results r join app_breakaway_social.league_members m on m.id=r.member_id where m.user_id=target and r.podium),
  'earnedAchievements',s->'earnedAchievements',
  'playerCard',s->'playerCard');
end $$;
revoke all on function app_breakaway_social.progress_track_levels(),app_breakaway_social.publish_progress(uuid,jsonb),app_breakaway_social.player_progress(uuid,uuid) from public,anon,authenticated;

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
 elsif action='getPlayerProgress' then
  if body - array['id'] <> '{}'::jsonb or jsonb_typeof(body->'id') is distinct from 'string' then raise exception 'Choose a player ID.';end if;
  return app_breakaway_social.player_progress(uid,target);
 elsif action='getPlayerProgressPublication' then
  if body <> '{}'::jsonb then raise exception 'Unexpected progress fields.';end if;
  return jsonb_build_object('revision',coalesce((select revision from app_breakaway_social.progress_publications where user_id=uid),0));
 elsif action='publishPlayerProgress' then
  return app_breakaway_social.publish_progress(uid,body);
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

commit;
