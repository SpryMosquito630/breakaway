-- Breakaway-only desired declarative schema. Existing application tables/Auth settings untouched.
-- Apply with weekly_leagues.sql and player_progress.sql before serving new RPC actions.
create schema if not exists app_breakaway_social;
revoke all on schema app_breakaway_social from public, anon, authenticated;
grant usage on schema app_breakaway_social to authenticated;
create table app_breakaway_social.profiles (
 user_id uuid primary key references auth.users on delete cascade,
 name text not null check(length(trim(name)) between 1 and 32),
 handle text not null unique check(handle ~ '^[a-z0-9_]{3,24}$'),
 position text not null default '' check(length(position)<=40),
 listed boolean not null default false,
 avatar_seed text constraint breakaway_avatar_preset check(avatar_seed is null or avatar_seed ~ '^ba1:[0-5]:[0-5]:[0-5]$')
);
create table app_breakaway_social.follows (
 follower_id uuid not null references app_breakaway_social.profiles on delete cascade,
 followed_id uuid not null references app_breakaway_social.profiles on delete cascade,
 primary key(follower_id,followed_id), check(follower_id<>followed_id)
);
create table app_breakaway_social.blocks (
 user_id uuid not null references auth.users on delete cascade,
 blocked_id uuid not null references auth.users on delete cascade,
 primary key(user_id,blocked_id),check(user_id<>blocked_id)
);
create table app_breakaway_social.practice_events (
 user_id uuid not null references auth.users on delete cascade,
 event_id text not null check(length(event_id) between 1 and 512),
 occurred_at timestamptz not null,
 local_day date not null,
 drill text not null check(length(drill) between 1 and 128),
 seconds integer not null check(seconds between 30 and 21600),
 primary key(user_id,event_id)
);
create table app_breakaway_social.daily_xp (
 user_id uuid not null references auth.users on delete cascade,
 utc_day date not null,
 xp integer not null check(xp between 0 and 200),
 primary key(user_id,utc_day)
);
create table app_breakaway_social.request_limits (
 user_id uuid not null references auth.users on delete cascade,
 minute timestamptz not null,
 requests integer not null check(requests between 1 and 120),
 primary key(user_id,minute)
);
-- All storage is private. Access is only through authenticated, narrowly scoped RPCs.
alter table app_breakaway_social.profiles enable row level security;
alter table app_breakaway_social.follows enable row level security;
alter table app_breakaway_social.blocks enable row level security;
alter table app_breakaway_social.practice_events enable row level security;
alter table app_breakaway_social.daily_xp enable row level security;
alter table app_breakaway_social.request_limits enable row level security;
revoke all on all tables in schema app_breakaway_social from public, anon, authenticated;
create index breakaway_profile_names on app_breakaway_social.profiles(lower(name) text_pattern_ops,user_id) where listed;
create index breakaway_followers on app_breakaway_social.follows(followed_id,follower_id);
create index breakaway_block_targets on app_breakaway_social.blocks(blocked_id,user_id);
create index breakaway_daily_weeks on app_breakaway_social.daily_xp(utc_day,user_id);
create index breakaway_event_dates on app_breakaway_social.practice_events(user_id,occurred_at,event_id);

create function app_breakaway_social.blocked(viewer uuid, target uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from app_breakaway_social.blocks b where
  (b.user_id=viewer and b.blocked_id=target) or (b.user_id=target and b.blocked_id=viewer));
$$;
create function app_breakaway_social.visible(viewer uuid, target uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from app_breakaway_social.profiles p where p.user_id=target
  and (p.user_id=viewer or p.listed) and (p.user_id=viewer or not app_breakaway_social.blocked(viewer,p.user_id)));
$$;
create function app_breakaway_social.player(viewer uuid,target uuid,counts boolean default false) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('kind','real','id',p.user_id,'name',p.name,'handle',p.handle,'position',p.position,
 'avatarSeed',coalesce(p.avatar_seed,p.user_id::text),'listed',p.listed,'achievementCount',null,
 'weeklyXp',coalesce((select sum(d.xp) from app_breakaway_social.daily_xp d where d.user_id=p.user_id
  and d.utc_day >= date_trunc('week',now() at time zone 'UTC')::date
  and d.utc_day < date_trunc('week',now() at time zone 'UTC')::date+7),0),
 'followerCount',case when counts then (select count(*) from app_breakaway_social.follows f where f.followed_id=p.user_id and exists(select 1 from app_breakaway_social.profiles other where other.user_id=f.follower_id and other.listed and not app_breakaway_social.blocked(viewer,other.user_id))) else null end,
 'followingCount',case when counts then (select count(*) from app_breakaway_social.follows f where f.follower_id=p.user_id and exists(select 1 from app_breakaway_social.profiles other where other.user_id=f.followed_id and other.listed and not app_breakaway_social.blocked(viewer,other.user_id))) else null end,
 'isFollowing',exists(select 1 from app_breakaway_social.follows f where f.follower_id=viewer and f.followed_id=p.user_id))
 from app_breakaway_social.profiles p where p.user_id=target and app_breakaway_social.visible(viewer,target);
$$;
-- Only this private dispatcher bypasses RLS. It always derives identity from auth.uid(),
-- rejects anonymous/unconfirmed accounts, locks the caller's account for mutations,
-- validates every supplied field and returns explicit projections. Never expose this schema.
create function app_breakaway_social.dispatch(action text,body jsonb) returns jsonb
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
 elsif action='setPlayerAvatar' then
  perform u.id from auth.users u where u.id=uid for update;
  if body - array['avatarSeed'] <> '{}'::jsonb or not body ? 'avatarSeed'
   or (jsonb_typeof(body->'avatarSeed') <> 'null' and (jsonb_typeof(body->'avatarSeed') <> 'string' or (body->>'avatarSeed') !~ '^ba1:[0-5]:[0-5]:[0-5]$')) then
   raise exception 'Choose a valid player avatar.';
  end if;
  update app_breakaway_social.profiles set avatar_seed=body->>'avatarSeed' where user_id=uid;
  if not found then raise exception 'Save your public player profile first.';end if;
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
revoke all on all functions in schema app_breakaway_social from public,anon,authenticated;
grant execute on function app_breakaway_social.dispatch(text,jsonb) to authenticated;
create function public.breakaway_social_call(action text,body jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select app_breakaway_social.dispatch(action,body); $$;
revoke all on function public.breakaway_social_call(text,jsonb) from public,anon;
grant execute on function public.breakaway_social_call(text,jsonb) to authenticated;
