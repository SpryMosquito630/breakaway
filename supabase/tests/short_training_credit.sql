-- Synthetic-only; run after avatar and short_training_credit in disposable Postgres.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values
 ('82000000-0000-0000-0000-000000000001',now(),false);
insert into app_breakaway_social.profiles(user_id,name,handle,listed,avatar_seed)
 values('82000000-0000-0000-0000-000000000001','Short training','short_training',true,'ba1:1:2:3');
update app_breakaway_social.league_config set activated_at=now()-interval '1 day';
set local role authenticated;
select set_config('request.jwt.claim.sub','82000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; bad jsonb; sec int; expected int:=0;
 stamp text:=to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"');
 day text:=to_char(now() at time zone 'UTC','YYYY-MM-DD'); event jsonb;
begin
 foreach sec in array array[1,9,10,29,30,60,21600] loop
  event:=jsonb_build_object('id','duration-'||sec,'date',stamp,'day',day,'drill','sole','seconds',sec);
  r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(event)));
  expected:=least(200,expected+least(200,10+(sec/60)*2));
  if (r->>'accepted')::int<>1 or (r->>'weeklyXp')::int<>expected then raise exception 'Duration % score mismatch: %',sec,r;end if;
 end loop;
 event:=jsonb_build_object('id','duration-1','date',stamp,'day',day,'drill','sole','seconds',1);
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(event)));
 if (r->>'accepted')::int<>0 or (r->>'conflicts')::int<>0 or (r->>'weeklyXp')::int<>200 then raise exception 'Short replay changed credit';end if;
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(event||'{"seconds":29}'::jsonb)));
 if (r->>'accepted')::int<>0 or (r->>'conflicts')::int<>1 or (r->>'weeklyXp')::int<>200 then raise exception 'Short conflict changed immutable credit';end if;
 foreach bad in array array['0'::jsonb,'-1','0.5','1.5','21601','30.0','null','"1"'] loop
  begin
   perform public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(event||jsonb_build_object('id','bad-'||bad::text,'seconds',bad))));
   raise exception 'Invalid duration accepted';
  exception when raise_exception then if sqlerrm='Invalid duration accepted' then raise;end if;end;
 end loop;
 event:=event||'{"id":"batch-good"}'::jsonb;
 begin
  perform public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(event,event||'{"id":"batch-bad","seconds":0}'::jsonb)));
  raise exception 'Invalid batch accepted';
 exception when raise_exception then if sqlerrm='Invalid batch accepted' then raise;end if;end;
 r:=public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(event)));
 if (r->>'accepted')::int<>1 then raise exception 'Invalid batch partially committed';end if;
 r:=public.breakaway_social_call('listAchievements','{}');
 if not exists(select 1 from jsonb_array_elements(r) a where a->>'id'='drills:1' and a->>'earnedAt' is not null and (a->>'value')::int=8) then raise exception 'Short event evidence missing';end if;
 r:=public.breakaway_social_call('getWeeklyLeague','{}');
 if (r->>'personalXp')::int<>200 then raise exception 'Short events did not reach league credit';end if;
 r:=public.breakaway_social_call('getPlayer','{}');
 if r->>'avatarSeed'<>'ba1:1:2:3' then raise exception 'Avatar projection regressed';end if;
 begin perform * from app_breakaway_social.practice_events;raise exception 'Private evidence read allowed';exception when insufficient_privilege then null;end;
 begin update app_breakaway_social.daily_xp set xp=1;raise exception 'Direct XP write allowed';exception when insufficient_privilege then null;end;
 begin perform public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(event),'userId','82000000-0000-0000-0000-000000000002'));raise exception 'Foreign identity accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if (select count(*) from app_breakaway_social.practice_events where user_id='82000000-0000-0000-0000-000000000001')<>8 then raise exception 'Rejected duration persisted';end if;
 if (select seconds from app_breakaway_social.practice_events where user_id='82000000-0000-0000-0000-000000000001' and event_id='duration-1')<>1 then raise exception 'Conflict rewrote seconds';end if;
 begin
  insert into app_breakaway_social.practice_events values('82000000-0000-0000-0000-000000000001','constraint-zero',now(),current_date,'sole',0);
  raise exception 'Storage zero accepted';
 exception when check_violation then null;end;
 perform app_breakaway_social.league_credit('82000000-0000-0000-0000-000000000001',now(),2000);
 if (select xp from app_breakaway_social.league_members where user_id='82000000-0000-0000-0000-000000000001' and week_start=date_trunc('week',now() at time zone 'UTC')::date)<>1400 then raise exception 'Weekly league cap changed';end if;
end $$;
rollback;
