-- Desired state: private owner-published DISPLAY summaries. Never competitive authority.
-- Apply after social.sql and weekly_leagues.sql. No raw training or assessment evidence.
create table app_breakaway_social.progress_publications (
 user_id uuid primary key references auth.users on delete cascade,
 revision bigint not null check(revision between 1 and 9007199254740991),
 summary jsonb not null check(jsonb_typeof(summary)='object')
);
alter table app_breakaway_social.progress_publications enable row level security;
revoke all on app_breakaway_social.progress_publications from public,anon,authenticated;

-- Generated canonical registry; tools/db/render-player-progress.py checks it for drift.
create function app_breakaway_social.progress_track_levels() returns jsonb
language sql immutable security invoker set search_path='' as $$
 select '{"showing-up":6,"on-a-roll":6,"plan-keeper":6,"long-game":6,"drill-finisher":6,"session-finisher":6,"time-on-ball":6,"explorer":6,"both-feet":6,"focused":6,"benchmark":6,"personal-best":6,"film-student":6,"reflective-player":6,"first-connection":1,"training-partner":1,"role-safe-hands":6,"role-keeper-footwork":6,"role-distribution":6,"role-shot-stopping":6,"role-one-on-one-defending":6,"role-reading-play":6,"role-defensive-footwork":6,"role-playing-out":6,"role-recovery-movement":6,"role-delivery":6,"role-winning-it-back":6,"role-first-touch":6,"role-passing":6,"role-turning-away":6,"role-turning":6,"role-ball-carrying":6,"role-creating-chances":6,"role-beating-player":6,"role-finishing":6,"role-close-control":6,"role-one-on-one-moves":6,"role-attacking-movement":6,"role-two-foot-finishing":6}'::jsonb;
$$;

create function app_breakaway_social.publish_progress(uid uuid,body jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare s jsonb; a jsonb; c jsonb; skill jsonb; expected bigint; previous app_breakaway_social.progress_publications%rowtype; clean jsonb; earned jsonb; count_tested integer:=0; rating_sum integer:=0; starting_rating integer; starting_stats jsonb; baseline_sum integer:=0; baseline_rating integer; ids text[]:=array['pace','shooting','passing','dribbling','defending','physical']; i integer; limits jsonb:=app_breakaway_social.progress_track_levels();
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
 if jsonb_typeof(c) is distinct from 'object' or c - array['overall','tested','starting','skills','startingStats'] <> '{}'::jsonb or jsonb_typeof(c->'skills') is distinct from 'array' or jsonb_array_length(c->'skills')<>6 or jsonb_typeof(c->'overall') is distinct from 'number' or (c->>'overall') !~ '^[0-9]{1,3}$' or jsonb_typeof(c->'tested') is distinct from 'number' or (c->>'tested') !~ '^[0-6]$' or jsonb_typeof(c->'starting') is distinct from 'boolean' then raise exception 'Invalid player card.';end if;
 starting_stats:=c->'startingStats';
 if c ? 'startingStats' then
  if jsonb_typeof(starting_stats) is distinct from 'object' or starting_stats - ids <> '{}'::jsonb then raise exception 'Invalid starting distribution.';end if;
  foreach starting_rating in array array[0,1,2,3,4,5] loop
   skill:=starting_stats->ids[starting_rating+1];
   if jsonb_typeof(skill) is distinct from 'number' or skill::text !~ '^[0-9]{1,3}$' or (skill::text)::integer not between 1 and 100 then raise exception 'Invalid starting distribution.';end if;
   baseline_sum:=baseline_sum+(skill::text)::integer;
  end loop;
  if baseline_sum not in (120,180,240,300) then raise exception 'Invalid starting distribution mean.';end if;
  baseline_rating:=baseline_sum/6;
  foreach starting_rating in array array[0,1,2,3,4,5] loop
   if abs((starting_stats->>ids[starting_rating+1])::integer-baseline_rating)>18 then raise exception 'Invalid starting distribution range.';end if;
  end loop;
  starting_rating:=null;
 end if;
 for i in 0..5 loop
  skill:=c->'skills'->i;
  if jsonb_typeof(skill) is distinct from 'object' or skill - array['id','rating','starting'] <> '{}'::jsonb or skill->>'id' is distinct from ids[i+1] or jsonb_typeof(skill->'rating') is distinct from 'number' or (skill->>'rating') !~ '^[0-9]{1,3}$' or (skill->>'rating')::integer>100 or jsonb_typeof(skill->'starting') is distinct from 'boolean' or ((skill->>'starting')::boolean and case when starting_stats is null then (skill->>'rating')::integer not in (20,30,40,50) else (skill->>'rating')::integer<>(starting_stats->>ids[i+1])::integer end) then raise exception 'Invalid player card skill.';end if;
  rating_sum:=rating_sum+(skill->>'rating')::integer;
  if (skill->>'starting')::boolean then
   if starting_stats is null then
   if starting_rating is not null and starting_rating<>(skill->>'rating')::integer then raise exception 'Inconsistent player card starting baseline.';end if;
   starting_rating:=(skill->>'rating')::integer;
   end if;
  else count_tested:=count_tested+1;end if;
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

create function app_breakaway_social.player_progress(viewer uuid,target uuid) returns jsonb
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
