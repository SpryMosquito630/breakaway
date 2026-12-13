-- Synthetic-only fixtures. Never run against hosted accounts.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values
 ('81000000-0000-0000-0000-000000000001',now(),false),
 ('81000000-0000-0000-0000-000000000002',now(),false),
 ('81000000-0000-0000-0000-000000000003',now(),false),
 ('81000000-0000-0000-0000-000000000004',null,false),
 ('81000000-0000-0000-0000-000000000005',now(),true);
insert into app_breakaway_social.profiles(user_id,name,handle,position,listed) values
 ('81000000-0000-0000-0000-000000000001','Avatar viewer','avatar_viewer','',true),
 ('81000000-0000-0000-0000-000000000002','Avatar target','avatar_target','',true),
 ('81000000-0000-0000-0000-000000000003','Hidden avatar','avatar_hidden','',false);
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-0000-0000-000000000002',true);
do $$ declare r jsonb; bad jsonb; begin
 begin perform avatar_seed from app_breakaway_social.profiles;raise exception 'Direct avatar read allowed';exception when insufficient_privilege then null;end;
 begin update app_breakaway_social.profiles set avatar_seed='ba1:1:2:3';raise exception 'Direct avatar update allowed';exception when insufficient_privilege then null;end;
 r:=public.breakaway_social_call('setPlayerAvatar','{"avatarSeed":"ba1:5:4:2"}');
 if r->>'avatarSeed'<>'ba1:5:4:2' then raise exception 'Chosen avatar did not round-trip';end if;
 foreach bad in array array['{}'::jsonb,'{"avatarSeed":"https://example.invalid/photo.jpg"}','{"avatarSeed":"ba1:6:0:0"}','{"avatarSeed":"ba1:0:0:0\n"}','{"avatarSeed":{}}','{"avatarSeed":4}','{"avatarSeed":"ba1:1:2:3","id":"81000000-0000-0000-0000-000000000001"}','{"avatarSeed":"ba1:1:2:3","photo":"private"}'] loop
  begin perform public.breakaway_social_call('setPlayerAvatar',bad);raise exception 'Invalid avatar accepted';exception when raise_exception then if sqlerrm='Invalid avatar accepted' then raise;end if;end;
 end loop;
 begin perform public.breakaway_social_call('setPlayerAvatar','{"avatarSeed":"ba1:1:2:3","userId":"81000000-0000-0000-0000-000000000001"}');raise exception 'Foreign owner accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','81000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.breakaway_social_call('getPlayer','{"id":"81000000-0000-0000-0000-000000000002"}');
 if r->>'avatarSeed'<>'ba1:5:4:2' then raise exception 'Target avatar not projected';end if;
 r:=public.breakaway_social_call('getPlayer','{"id":"81000000-0000-0000-0000-000000000001"}');
 if r->>'avatarSeed'<>'81000000-0000-0000-0000-000000000001' then raise exception 'Viewer inherited target avatar';end if;
 if public.breakaway_social_call('getPlayer','{"id":"81000000-0000-0000-0000-000000000003"}') is not null then raise exception 'Hidden player exposed';end if;
end $$;
select public.breakaway_social_call('blockPlayer','{"id":"81000000-0000-0000-0000-000000000002"}');
do $$ begin
 if public.breakaway_social_call('getPlayer','{"id":"81000000-0000-0000-0000-000000000002"}') is not null then raise exception 'Blocked avatar exposed';end if;
end $$;
select set_config('request.jwt.claim.sub','81000000-0000-0000-0000-000000000002',true);
do $$ declare r jsonb; begin
 r:=public.breakaway_social_call('setPlayerAvatar','{"avatarSeed":null}');
 if r->>'avatarSeed'<>'81000000-0000-0000-0000-000000000002' then raise exception 'Clear did not remove preset';end if;
end $$;
select set_config('request.jwt.claim.sub','81000000-0000-0000-0000-000000000004',true);
do $$ begin
 begin perform public.breakaway_social_call('setPlayerAvatar','{"avatarSeed":"ba1:1:2:3"}');raise exception 'Unconfirmed account accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','81000000-0000-0000-0000-000000000005',true);
do $$ begin
 begin perform public.breakaway_social_call('setPlayerAvatar','{"avatarSeed":"ba1:1:2:3"}');raise exception 'Anonymous account accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 begin update app_breakaway_social.profiles set avatar_seed='arbitrary URL';raise exception 'Constraint bypassed';exception when check_violation then null;end;
end $$;
rollback;
