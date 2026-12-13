-- Read-only metadata only. No IDs, email, avatars, tokens or private records.
select jsonb_build_object(
 'dispatcherReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc) in ('11ed043a1bb173f8868b03c7a41618f7','7d8bba701ce2fabb705f3791ecb1891f') and prosecdef and proconfig=array['search_path=""']::text[]),
 'dispatcherInstalled',exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc)='7d8bba701ce2fabb705f3791ecb1891f' and prosecdef and proconfig=array['search_path=""']::text[]),
 'playerReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.player(uuid,uuid,boolean)'::regprocedure and md5(prosrc) in ('e122602cbaa437938b5c0a9321337e5d','5b14bdbc977f514151412d74b914602f') and not prosecdef and proconfig=array['search_path=""']::text[]),
 'playerInstalled',exists(select 1 from pg_proc where oid='app_breakaway_social.player(uuid,uuid,boolean)'::regprocedure and md5(prosrc)='5b14bdbc977f514151412d74b914602f' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'avatarColumn',exists(select 1 from pg_attribute where attrelid='app_breakaway_social.profiles'::regclass and attname='avatar_seed' and not attisdropped and atttypid='text'::regtype and not attnotnull),
 'avatarConstraint',exists(select 1 from pg_constraint where conrelid='app_breakaway_social.profiles'::regclass and conname='breakaway_avatar_preset' and convalidated and pg_get_constraintdef(oid)='CHECK (((avatar_seed IS NULL) OR (avatar_seed ~ ''^ba1:[0-5]:[0-5]:[0-5]$''::text)))'),
 'profileRls',exists(select 1 from pg_class where oid='app_breakaway_social.profiles'::regclass and relrowsecurity),
 'clientProfilePrivileges',(has_table_privilege('anon','app_breakaway_social.profiles','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated','app_breakaway_social.profiles','SELECT,INSERT,UPDATE,DELETE')),
 'clientPrivateHelperPrivileges',(has_function_privilege('anon','app_breakaway_social.player(uuid,uuid,boolean)','EXECUTE') or has_function_privilege('authenticated','app_breakaway_social.player(uuid,uuid,boolean)','EXECUTE')),
 'authenticatedDispatch',has_function_privilege('authenticated','app_breakaway_social.dispatch(text,jsonb)','EXECUTE'),
 'anonymousDispatch',has_function_privilege('anon','app_breakaway_social.dispatch(text,jsonb)','EXECUTE'),
 'authenticatedRpc',has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'anonymousRpc',has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE')
) as player_avatar_metadata;
