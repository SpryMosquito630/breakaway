-- Synthetic disposable-Postgres fixtures only. Transaction rolls back every generated row.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values ('92000000-0000-0000-0000-000000000001',now(),false);
insert into app_breakaway_social.profiles(user_id,name,handle,position,listed) values ('92000000-0000-0000-0000-000000000001','Baseline fixture','baseline_fixture','',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000001',true);
do $$
declare s jsonb; c jsonb; r jsonb; bad jsonb; baseline integer; revision integer:=0; actual jsonb;
begin
 s:=jsonb_build_object('totalXp',0,'currentStreak',0,'streakExpiresAt',floor(extract(epoch from now()+interval '1 hour')*1000),'earnedAchievements','[]'::jsonb);
 foreach baseline in array array[20,30,40,50] loop
  select jsonb_build_object('overall',baseline,'tested',0,'starting',true,'skills',jsonb_agg(jsonb_build_object('id',id,'rating',baseline,'starting',true) order by ord)) into c
   from unnest(array['pace','shooting','passing','dribbling','defending','physical']) with ordinality a(id,ord);
  r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',revision,'summary',s||jsonb_build_object('playerCard',c)));
  if r->>'status'<>'saved' then raise exception 'Valid starting baseline % rejected',baseline;end if;
  revision:=(r->>'revision')::integer;
  actual:=public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid()));
  if actual->'playerCard' is distinct from c then raise exception 'Published baseline % changed',baseline;end if;
  -- A measured zero replaces only its matching starting attribute.
  c:=jsonb_set(jsonb_set(jsonb_set(jsonb_set(c,'{skills,0,rating}','0'),'{skills,0,starting}','false'),'{tested}','1'),'{overall}',to_jsonb(round(baseline*5/6.0)::integer));
  r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',revision,'summary',s||jsonb_build_object('playerCard',c)));
  if r->>'status'<>'saved' then raise exception 'Measured zero with baseline % rejected',baseline;end if;
  revision:=(r->>'revision')::integer;
  actual:=public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid()));
  if actual->'playerCard' is distinct from c then raise exception 'Measured zero or baseline % changed',baseline;end if;
 end loop;
 -- All measured values remain unrestricted integers in [0,100], including 31.
 select jsonb_build_object('overall',45,'tested',6,'starting',false,'skills',jsonb_agg(jsonb_build_object('id',id,'rating',rating,'starting',false) order by ord)) into c
  from unnest(array['pace','shooting','passing','dribbling','defending','physical'],array[0,1,31,40,99,100]) with ordinality a(id,rating,ord);
 r:=public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',revision,'summary',s||jsonb_build_object('playerCard',c)));
 if r->>'status'<>'saved' then raise exception 'Actual measured values rejected';end if;
 revision:=(r->>'revision')::integer;
 foreach bad in array array[
  -- A coherent average cannot authorize an unsupported starting value.
  jsonb_build_object('overall',31,'tested',0,'starting',true,'skills',(select jsonb_agg(jsonb_build_object('id',id,'rating',31,'starting',true) order by ord) from unnest(array['pace','shooting','passing','dribbling','defending','physical']) with ordinality a(id,ord))),
  -- Every individual starting value is allowed, but their mixed baseline is not.
  jsonb_build_object('overall',25,'tested',0,'starting',true,'skills',(select jsonb_agg(jsonb_build_object('id',id,'rating',case when ord=1 then 50 else 20 end,'starting',true) order by ord) from unnest(array['pace','shooting','passing','dribbling','defending','physical']) with ordinality a(id,ord))),
  -- Mixed baselines remain invalid alongside actual measured zero.
  jsonb_build_object('overall',23,'tested',1,'starting',true,'skills',(select jsonb_agg(jsonb_build_object('id',id,'rating',case when ord=1 then 0 when ord=2 then 20 else 30 end,'starting',ord<>1) order by ord) from unnest(array['pace','shooting','passing','dribbling','defending','physical']) with ordinality a(id,ord))),
  jsonb_set(c,'{skills,0,rating}','101'),jsonb_set(c,'{skills,0,rating}','-1'),jsonb_set(c,'{skills,0,rating}','31.5'),jsonb_set(c,'{skills,0,rating}','"31"')
 ] loop
  begin
   perform public.breakaway_social_call('publishPlayerProgress',jsonb_build_object('baseRevision',revision,'summary',s||jsonb_build_object('playerCard',bad)));
   raise exception 'Invalid starting/actual score accepted';
  exception when raise_exception then
   if sqlerrm='Invalid starting/actual score accepted' then raise;end if;
  end;
 end loop;
 actual:=public.breakaway_social_call('getPlayerProgress',jsonb_build_object('id',auth.uid()));
 if actual->'playerCard' is distinct from c then raise exception 'Rejected snapshot changed saved card';end if;
end $$;
reset role;
rollback;
