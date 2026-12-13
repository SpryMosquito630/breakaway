-- Synthetic fixtures on disposable PostgreSQL only; no hosted or real accounts.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values
 ('90000000-0000-0000-0000-000000000001',now(),false),
 ('90000000-0000-0000-0000-000000000002',now(),false),
 ('90000000-0000-0000-0000-000000000003',now(),false),
 ('90000000-0000-0000-0000-000000000004',null,false),
 ('90000000-0000-0000-0000-000000000005',now(),true);
insert into app_breakaway_social.profiles(user_id,name,handle,position,listed) values
 ('90000000-0000-0000-0000-000000000001','Viewer','fixture_viewer','',true),
 ('90000000-0000-0000-0000-000000000002','Target','fixture_target','',true),
 ('90000000-0000-0000-0000-000000000003','Hidden','fixture_hidden','',false);
insert into app_breakaway_social.league_tiers values ('90000000-0000-0000-0000-000000000002',4);
insert into app_breakaway_social.league_cohorts(id,week_start,tier,ordinal,settled_at) values
 ('99000000-0000-0000-0000-000000000001',date_trunc('week',now())::date-14,2,1,now()),
 ('99000000-0000-0000-0000-000000000002',date_trunc('week',now())::date-7,3,1,null);
insert into app_breakaway_social.league_members(id,cohort_id,user_id,week_start,xp) values
 ('99100000-0000-0000-0000-000000000001','99000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000002',date_trunc('week',now())::date-14,20),
 ('99100000-0000-0000-0000-000000000002','99000000-0000-0000-0000-000000000002','90000000-0000-0000-0000-000000000002',date_trunc('week',now())::date-7,20),
 ('99100000-0000-0000-0000-000000000003','99000000-0000-0000-0000-000000000002','90000000-0000-0000-0000-000000000001',date_trunc('week',now())::date-7,10);
insert into app_breakaway_social.league_results values ('99100000-0000-0000-0000-000000000001',1,2,20,3,'promoted',true);
create temporary table progress_test_summary(s jsonb);
insert into progress_test_summary select jsonb_build_object('totalXp',1234,'currentStreak',7,'streakExpiresAt',floor(extract(epoch from now()+interval '1 hour')*1000),'earnedAchievements',jsonb_build_array(jsonb_build_object('trackId','benchmark','level',3),jsonb_build_object('trackId','first-connection','level',1),jsonb_build_object('trackId','role-passing','level',2)),'playerCard',jsonb_build_object('overall',50,'tested',0,'starting',true,'skills',(select jsonb_agg(jsonb_build_object('id',id,'rating',50,'starting',true) order by ord) from unnest(array['pace','shooting','passing','dribbling','defending','physical']) with ordinality a(id,ord))));
grant select on progress_test_summary to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','90000000-0000-0000-0000-000000000002',true);
do $$ declare r jsonb; s jsonb; bad jsonb; key text; begin
 select t.s into s from progress_test_summary t;
 begin perform * from app_breakaway_social.progress_publications;raise exception 'Direct storage read allowed';exception when insufficient_privilege then null;end;
 begin perform app_breakaway_social.player_progress(auth.uid(),auth.uid());raise exception 'Private helper callable';exception when insufficient_privilege then null;end;
 r:=public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid()));
 if r->'totalXp'<>'null'::jsonb or r->'earnedAchievements'<>'null'::jsonb or r->'playerCard'<>'null'::jsonb then raise exception 'Missing summary fabricated';end if;
 r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',0,'summary',s));
 if r->>'status'<>'saved' or (r->>'revision')::int<>1 then raise exception 'First summary failed';end if;
 r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',0,'summary',s));
 if r->>'status'<>'unchanged' or (r->>'revision')::int<>1 then raise exception 'Replay not idempotent';end if;
 r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',0,'summary',jsonb_set(s,'{currentStreak}','8')));
 if r->>'status'<>'conflict' then raise exception 'Stale concurrent snapshot accepted';end if;
 -- An empty newly restored device cannot retract lifetime XP or earned levels.
 r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',1,'summary',jsonb_set(jsonb_set(s,'{earnedAchievements}','[]'),'{totalXp}','0')));
 if r->>'status'<>'unchanged' then raise exception 'Lifetime display evidence retracted';end if;
 foreach bad in array array[
  s||'{"email":"private"}',
  s||'{"totalXp":-1}',
  s||'{"currentStreak":36601}',
  s||'{"earnedAchievements":[{"trackId":"unknown","level":1}]}',
  s||'{"earnedAchievements":[{"trackId":"first-connection","level":2}]}',
  s||'{"earnedAchievements":[{"trackId":"benchmark","level":0}]}',
  s||'{"earnedAchievements":[{"trackId":"benchmark","level":1,"earnedAt":"2026-01-01"}]}',
  s||'{"earnedAchievements":[{"trackId":"benchmark","level":1},{"trackId":"benchmark","level":2}]}',
  jsonb_set(s,'{playerCard,tested}','6'),
  jsonb_set(s,'{playerCard,skills,0,rating}','999'),
  jsonb_set(s,'{streakExpiresAt}',to_jsonb(floor(extract(epoch from now()+interval '27 hours')*1000)))
 ] loop
  begin perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',1,'summary',bad));raise exception 'Invalid snapshot accepted';exception when raise_exception then if sqlerrm='Invalid snapshot accepted' then raise;end if;end;
 end loop;
 foreach key in array array['totalXp','currentStreak','earnedAchievements','streakExpiresAt','playerCard'] loop
  begin perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',1,'summary',s-key));raise exception 'Missing summary key accepted';exception when raise_exception then if sqlerrm='Missing summary key accepted' then raise;end if;end;
 end loop;
 foreach key in array array['overall','tested','starting','skills'] loop
  begin perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',1,'summary',jsonb_set(s,'{playerCard}',(s->'playerCard')-key)));raise exception 'Missing card key accepted';exception when raise_exception then if sqlerrm='Missing card key accepted' then raise;end if;end;
 end loop;
 foreach key in array array['id','rating','starting'] loop
  begin perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',1,'summary',jsonb_set(s,'{playerCard,skills,0}',(s->'playerCard'->'skills'->0)-key)));raise exception 'Missing skill key accepted';exception when raise_exception then if sqlerrm='Missing skill key accepted' then raise;end if;end;
 end loop;
 begin perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('userId','90000000-0000-0000-0000-000000000001','baseRevision',1,'summary',s));raise exception 'Foreign owner accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','90000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.breakaway_social_call('getPlayerProgress','{"id":"90000000-0000-0000-0000-000000000002"}');
 if (r->>'totalXp')::int<>1234 or (r->>'currentStreak')::int<>7 or jsonb_array_length(r->'earnedAchievements')<>3 or (r->>'currentLeagueTier')::int<>5 or (r->>'topThreeFinishes')::int<>1 then raise exception 'Target summary missing';end if;
 if r - array['totalXp','currentStreak','currentLeagueTier','topThreeFinishes','earnedAchievements','playerCard']<>'{}'::jsonb or r::text like '%ExpiresAt%' or r::text like '%earnedAt%' then raise exception 'Private fields exposed';end if;
 if public.breakaway_social_call('getPlayerProgress','{"id":"90000000-0000-0000-0000-000000000003"}') is not null then raise exception 'Hidden summary exposed';end if;
 if public.breakaway_social_call('getPlayerProgress','{"id":"99999999-0000-0000-0000-000000000000"}') is not null then raise exception 'Missing profile exposed';end if;
end $$;
select public.breakaway_social_call('blockPlayer','{"id":"90000000-0000-0000-0000-000000000002"}');
do $$ begin if public.breakaway_social_call('getPlayerProgress','{"id":"90000000-0000-0000-0000-000000000002"}') is not null then raise exception 'Blocked target exposed';end if;end $$;
select set_config('request.jwt.claim.sub','90000000-0000-0000-0000-000000000002',true);
do $$ begin if public.breakaway_social_call('getPlayerProgress','{"id":"90000000-0000-0000-0000-000000000001"}') is not null then raise exception 'Blocker exposed';end if;end $$;
select set_config('request.jwt.claim.sub','90000000-0000-0000-0000-000000000003',true);
do $$ declare s jsonb;begin
 if public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid())) is null then raise exception 'Hidden self unavailable';end if;
 select t.s into s from progress_test_summary t;
 begin perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',0,'summary',s));raise exception 'Unlisted publication allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
-- Expired streak becomes unknown; lifetime fields remain. No read settles competitions.
update app_breakaway_social.progress_publications set summary=jsonb_set(summary,'{streakExpiresAt}',to_jsonb(floor(extract(epoch from now()-interval '1 second')*1000)));
do $$ declare before_rows jsonb;after_rows jsonb;r jsonb;begin
 if (select count(*) from app_breakaway_social.league_members)<>3 or (select count(*) from app_breakaway_social.league_results)<>1 or (select count(*) from app_breakaway_social.league_cohorts where settled_at is null)<>1 or exists(select 1 from app_breakaway_social.daily_xp) or exists(select 1 from app_breakaway_social.practice_events) then raise exception 'Publication mutated competitive evidence';end if;
 select jsonb_build_object('tiers',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.league_tiers t),'cohorts',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.league_cohorts t),'results',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.league_results t),'xp',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.daily_xp t)) into before_rows;
 r:=app_breakaway_social.player_progress('90000000-0000-0000-0000-000000000002','90000000-0000-0000-0000-000000000002');
 if r->'currentStreak'<>'null'::jsonb or (r->>'totalXp')::int<>1234 then raise exception 'Expired streak fabricated';end if;
 select jsonb_build_object('tiers',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.league_tiers t),'cohorts',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.league_cohorts t),'results',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.league_results t),'xp',(select jsonb_agg(to_jsonb(t)) from app_breakaway_social.daily_xp t)) into after_rows;
 if before_rows is distinct from after_rows then raise exception 'Display read changed competitive storage';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','90000000-0000-0000-0000-000000000004',true);
do $$ begin begin perform public.breakaway_social_call('getPlayerProgress','{"id":"90000000-0000-0000-0000-000000000002"}');raise exception 'Unverified allowed';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','90000000-0000-0000-0000-000000000005',true);
do $$ begin begin perform public.breakaway_social_call('getPlayerProgress','{"id":"90000000-0000-0000-0000-000000000002"}');raise exception 'Anonymous account allowed';exception when insufficient_privilege then null;end;end $$;
reset role;
set local role anon;
do $$ begin begin perform public.breakaway_social_call('getPlayerProgress','{}');raise exception 'Anonymous RPC allowed';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
