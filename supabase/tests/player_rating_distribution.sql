-- Synthetic disposable-Postgres fixtures only; rollback leaves no generated rows.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values ('93000000-0000-0000-0000-000000000001',now(),false);
insert into app_breakaway_social.profiles(user_id,name,handle,position,listed) values ('93000000-0000-0000-0000-000000000001','Distribution fixture','distribution_fixture','',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','93000000-0000-0000-0000-000000000001',true);
do $$
declare s jsonb; c jsonb; r jsonb; bad jsonb; baseline integer; revision integer:=0; actual jsonb; vector jsonb; ratings integer[];
begin
 s:=jsonb_build_object('totalXp',0,'currentStreak',0,'streakExpiresAt',floor(extract(epoch from now()+interval '1 hour')*1000),'earnedAchievements','[]'::jsonb);
 foreach baseline in array array[20,30,40,50] loop
  ratings:=array[baseline-2,baseline-6,baseline-1,baseline-3,baseline+6,baseline+6];
  select jsonb_object_agg(id,rating) into vector from unnest(array['pace','shooting','passing','dribbling','defending','physical'],ratings) a(id,rating);
  select jsonb_build_object('overall',baseline,'tested',0,'starting',true,'startingStats',vector,'skills',jsonb_agg(jsonb_build_object('id',id,'rating',rating,'starting',true) order by ord)) into c
   from unnest(array['pace','shooting','passing','dribbling','defending','physical'],ratings) with ordinality a(id,rating,ord);
  r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',revision,'summary',s||jsonb_build_object('playerCard',c)));
  if r->>'status'<>'saved' then raise exception 'Valid starting distribution % rejected',baseline;end if;
  revision:=(r->>'revision')::integer;
  actual:=public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid()));
  if actual->'playerCard' is distinct from c then raise exception 'Published distribution % changed',baseline;end if;
  c:=jsonb_set(jsonb_set(jsonb_set(jsonb_set(c,'{skills,0,rating}','0'),'{skills,0,starting}','false'),'{tested}','1'),'{overall}',to_jsonb(round((baseline*6-ratings[1])/6.0)::integer));
  r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',revision,'summary',s||jsonb_build_object('playerCard',c)));
  if r->>'status'<>'saved' then raise exception 'Measured zero with distribution % rejected',baseline;end if;
  revision:=(r->>'revision')::integer;
  actual:=public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid()));
  if actual->'playerCard' is distinct from c then raise exception 'Measured zero or starting distribution changed';end if;
 end loop;
 foreach bad in array array[
  c-'startingStats',
  jsonb_set(c,'{startingStats}','null'),
  jsonb_set(c,'{startingStats}','[]'),
  jsonb_set(c,'{startingStats}',(c->'startingStats')-'pace'),
  jsonb_set(c,'{startingStats}',(c->'startingStats')||'{"private":"no"}'),
  jsonb_set(c,'{startingStats,pace}','49'),
  jsonb_set(c,'{startingStats,pace}','48.5'),
  jsonb_set(c,'{startingStats,pace}','"48"'),
  jsonb_set(c,'{startingStats,pace}','0'),
  jsonb_set(c,'{startingStats}',jsonb_build_object('pace',1,'shooting',91,'passing',49,'dribbling',47,'defending',56,'physical',56)),
  jsonb_set(c,'{skills,1,rating}','45'),
  jsonb_set(c,'{overall}','99'),
  jsonb_set(c,'{tested}','0')
 ] loop
  begin
   perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',revision,'summary',s||jsonb_build_object('playerCard',bad)));
   raise exception 'Invalid distribution accepted';
  exception when raise_exception then if sqlerrm='Invalid distribution accepted' then raise;end if;end;
 end loop;
 actual:=public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid()));
 if actual->'playerCard' is distinct from c then raise exception 'Rejected distribution changed saved card';end if;
end $$;
reset role;
do $$ begin
 if exists(select 1 from app_breakaway_social.practice_events) or exists(select 1 from app_breakaway_social.daily_xp) or exists(select 1 from app_breakaway_social.league_members) then raise exception 'Card distribution awarded competitive credit';end if;
end $$;
rollback;
