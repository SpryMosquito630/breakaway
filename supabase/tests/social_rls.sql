-- Disposable PostgreSQL/Supabase only; every fixture is rolled back.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values
 ('11111111-1111-1111-1111-111111111111',now(),false),
 ('22222222-2222-2222-2222-222222222222',now(),false),
 ('33333333-3333-3333-3333-333333333333',now(),false),
 ('44444444-4444-4444-4444-444444444444',null,false),
 ('55555555-5555-5555-5555-555555555555',now(),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',true);
select public.breakaway_social_call('savePublicProfile','{"name":"Alice","handle":"alice","listed":true}');
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',true);
select public.breakaway_social_call('savePublicProfile','{"name":"Bob","handle":"bob","listed":true}');
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',true);
select public.breakaway_social_call('savePublicProfile','{"name":"Carol","handle":"carol","listed":false}');
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',true);
do $$ declare r jsonb; c text; begin
 -- Storage is not client-readable or writable, including private event evidence.
 begin perform * from app_breakaway_social.practice_events; raise exception 'Private evidence leaked';exception when insufficient_privilege then null;end;
 begin update app_breakaway_social.daily_xp set xp=999;raise exception 'Direct score write permitted';exception when insufficient_privilege then null;end;
 begin insert into app_breakaway_social.profiles(user_id,name,handle,position,listed) values(auth.uid(),'Fake','fake','',true);raise exception 'Direct profile write permitted';exception when insufficient_privilege then null;end;
 if public.breakaway_social_call('getPlayer','{"id":"33333333-3333-3333-3333-333333333333"}') is not null then raise exception 'Private alias exposed';end if;
 r:=public.breakaway_social_call('searchPlayers','{}');
 if jsonb_array_length(r->'items')<>2 or r::text like '%Carol%' then raise exception 'Private directory leak';end if;
 r:=public.breakaway_social_call('getWeeklyLeaderboard','{"limit":1}');
 if jsonb_array_length(r->'items')<>1 or (r->'items'->0->>'xp')::int<>0 or r->>'nextCursor' is null then raise exception 'Zero-XP players missing';end if;
 c:=r->>'nextCursor';r:=public.breakaway_social_call('getWeeklyLeaderboard',jsonb_build_object('limit',1,'cursor',c));
 if jsonb_array_length(r->'items')<>1 or (r->'items'->0->>'rank')::int<>2 then raise exception 'Rank page incomplete';end if;
 begin perform public.breakaway_social_call('savePublicProfile','{"name":"Leak","handle":"leak","listed":true,"photo":"private"}');raise exception 'Unknown profile field allowed';exception when raise_exception then if sqlerrm='Unknown profile field allowed' then raise;end if;end;
 begin perform public.breakaway_social_call('savePublicProfile','{"name":"Leak","handle":"leak","listed":true,"user_id":"22222222-2222-2222-2222-222222222222"}');raise exception 'Foreign ownership accepted';exception when insufficient_privilege then null;end;
 begin perform public.breakaway_social_call('getPlayer','{"id":"../private"}');raise exception 'Invalid ID accepted';exception when raise_exception then if sqlerrm='Invalid ID accepted' then raise;end if;end;
end $$;
select public.breakaway_social_call('setFollowing','{"id":"22222222-2222-2222-2222-222222222222","desired":true}');
select public.breakaway_social_call('setFollowing','{"id":"22222222-2222-2222-2222-222222222222","desired":true}');
do $$ declare r jsonb;begin
 r:=public.breakaway_social_call('getPlayer','{"id":"22222222-2222-2222-2222-222222222222"}');
 if (r->>'followerCount')::int<>1 then raise exception 'Follow retry doubled count';end if;
 r:=public.breakaway_social_call('getFollowing','{}');if jsonb_array_length(r->'items')<>1 then raise exception 'Following list incorrect';end if;
 begin perform public.breakaway_social_call('setFollowing','{"id":"11111111-1111-1111-1111-111111111111","desired":true}');raise exception 'Self follow accepted';exception when raise_exception then if sqlerrm='Self follow accepted' then raise;end if;end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',true);
select public.breakaway_social_call('setFollowing','{"id":"11111111-1111-1111-1111-111111111111","desired":true}');
select public.breakaway_social_call('blockPlayer','{"id":"11111111-1111-1111-1111-111111111111"}');
do $$ declare r jsonb;begin
 if public.breakaway_social_call('getPlayer','{"id":"11111111-1111-1111-1111-111111111111"}') is not null then raise exception 'Blocked profile leaked to blocker';end if;
 r:=public.breakaway_social_call('getBlocked','{}');if jsonb_array_length(r->'items')<>1 then raise exception 'Own blocked management missing';end if;
 r:=public.breakaway_social_call('getPlayer','{}');if (r->>'followerCount')::int<>0 or (r->>'followingCount')::int<>0 then raise exception 'Block did not remove both edges';end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',true);
do $$ declare r jsonb;begin
 if public.breakaway_social_call('getPlayer','{"id":"22222222-2222-2222-2222-222222222222"}') is not null then raise exception 'Blocker profile leaked';end if;
 r:=public.breakaway_social_call('searchPlayers','{}');if jsonb_array_length(r->'items')<>1 then raise exception 'Blocked alias in search';end if;
 r:=public.breakaway_social_call('getWeeklyLeaderboard','{}');if jsonb_array_length(r->'items')<>1 then raise exception 'Blocked alias in ranking';end if;
 begin perform public.breakaway_social_call('setFollowing','{"id":"22222222-2222-2222-2222-222222222222","desired":true}');raise exception 'Blocked follow accepted';exception when insufficient_privilege then null;end;
 begin perform public.breakaway_social_call('listAchievements','{"id":"22222222-2222-2222-2222-222222222222"}');raise exception 'Foreign achievements exposed';exception when insufficient_privilege then null;end;
end $$;
-- Entire batches are atomic. A rejected second record must roll back the first.
do $$ declare events jsonb; r jsonb; stamp text:=to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'); day text:=to_char(now() at time zone 'UTC','YYYY-MM-DD');before_xp int;begin
 events:=jsonb_build_array(jsonb_build_object('id','one','date',stamp,'day',day,'drill','sole','seconds',300));
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',events));if (r->>'accepted')::int<>1 or (r->>'weeklyXp')::int<>20 then raise exception 'Initial practice scoring failed';end if;
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',events));if (r->>'accepted')::int<>0 or (r->>'weeklyXp')::int<>20 then raise exception 'Replay awarded twice';end if;
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','one','date',stamp,'day',day,'drill','sole','seconds',600))));if (r->>'conflicts')::int<>1 or (r->>'weeklyXp')::int<>20 then raise exception 'Changed event altered immutable score';end if;
 begin perform public.breakaway_social_call('syncPractice',jsonb_build_object('events',events||jsonb_build_array(jsonb_build_object('id','naive','date','2026-12-01T12:00:00','day',day,'drill','sole','seconds',300))));raise exception 'Naive date accepted';exception when raise_exception then if sqlerrm='Naive date accepted' then raise;end if;end;
 begin perform public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','partial','date',stamp,'day',day,'drill','sole','seconds',300),jsonb_build_object('id','bad','date',stamp,'day','2026-02-30','drill','sole','seconds',300))));raise exception 'Invalid calendar day accepted';exception when raise_exception or datetime_field_overflow then if sqlerrm='Invalid calendar day accepted' then raise;end if;end;
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','partial','date',stamp,'day',day,'drill','sole','seconds',300))));if (r->>'accepted')::int<>1 then raise exception 'Rejected batch partially committed';end if;
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','cap','date',stamp,'day',day,'drill','sole','seconds',21600))));if (r->>'weeklyXp')::int<>200 then raise exception 'Daily cap exceeded';end if;
 begin perform public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','forged','date',stamp,'day',day,'drill','sole','seconds',300,'weeklyXp',999))));raise exception 'Forged score accepted';exception when raise_exception then if sqlerrm='Forged score accepted' then raise;end if;end;
 r:=public.breakaway_social_call('listAchievements','{}');if not exists(select 1 from jsonb_array_elements(r) a where a->>'id'='drills:1' and a->>'earnedAt' is not null) then raise exception 'Persistent award missing';end if;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',true);
do $$ begin begin perform public.breakaway_social_call('searchPlayers','{}');raise exception 'Unconfirmed account allowed';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','55555555-5555-5555-5555-555555555555',true);
do $$ begin begin perform public.breakaway_social_call('searchPlayers','{}');raise exception 'Anonymous identity allowed';exception when insufficient_privilege then null;end;end $$;
reset role;
set local role anon;
do $$ begin begin perform public.breakaway_social_call('searchPlayers','{}');raise exception 'Anonymous RPC permitted';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
