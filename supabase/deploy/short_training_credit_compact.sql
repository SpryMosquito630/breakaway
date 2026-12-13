-- Generated from declarative desired state by tools/db/render-short-training-credit.py.
-- Apply only after the reviewed avatar overlay. No records, grants, owners or other functions change.
-- Preserves auth.uid(), immutable dedupe, account lock, XP formula and UTC/league caps.
begin;
set local lock_timeout='10s';
lock table app_breakaway_social.practice_events in access exclusive mode;
do $guard$ begin
 if not exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc) in ('7d8bba701ce2fabb705f3791ecb1891f','c8b66c643e11a5829096766f328f0270') and prosecdef and proconfig=array['search_path=""']::text[]) then
  raise exception 'Unreviewed social dispatcher; no changes applied.';
 end if;
 if not exists(select 1 from pg_constraint where conrelid=to_regclass('app_breakaway_social.practice_events') and conname='practice_events_seconds_check' and contype='c' and convalidated and pg_get_constraintdef(oid) in ('CHECK (((seconds >= 30) AND (seconds <= 21600)))','CHECK (((seconds >= 1) AND (seconds <= 21600)))')) then
  raise exception 'Unreviewed practice duration constraint; no changes applied.';
 end if;
 if not ((not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='app_breakaway_social' and c.relkind='r'
 and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')))) and (not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='app_breakaway_social' and p.oid<>to_regprocedure('app_breakaway_social.dispatch(text,jsonb)')
 and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))))
 and has_schema_privilege('authenticated','app_breakaway_social','USAGE')
 and not has_schema_privilege('anon','app_breakaway_social','USAGE')
 and not has_schema_privilege('authenticated','app_breakaway_social','CREATE')
 and not has_schema_privilege('anon','app_breakaway_social','CREATE')
 and has_function_privilege('authenticated','app_breakaway_social.dispatch(text,jsonb)','EXECUTE')
 and not has_function_privilege('anon','app_breakaway_social.dispatch(text,jsonb)','EXECUTE')
 and has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE')
 and not has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE')
 and exists(select 1 from pg_proc where oid=to_regprocedure('public.breakaway_social_call(text,jsonb)') and not prosecdef and proconfig=array['search_path=""']::text[])) then
  raise exception 'Unreviewed private social access; no changes applied.';
 end if;
end $guard$;
do $constraint$ begin
 if not exists(select 1 from pg_constraint where conrelid=to_regclass('app_breakaway_social.practice_events') and conname='practice_events_seconds_check' and contype='c' and convalidated and pg_get_constraintdef(oid)='CHECK (((seconds >= 1) AND (seconds <= 21600)))') then
  alter table app_breakaway_social.practice_events drop constraint practice_events_seconds_check;
  alter table app_breakaway_social.practice_events add constraint practice_events_seconds_check check(seconds between 1 and 21600);
 end if;
end $constraint$;
do $patch$
declare definition text;
begin
 select pg_get_functiondef(oid) into definition from pg_proc
 where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc)='7d8bba701ce2fabb705f3791ecb1891f';
 if found then
  if (length(definition)-length(replace(definition,$before$(ev->>'seconds') !~ '^[0-9]{2,5}$'$before$,'')))<>length($before$(ev->>'seconds') !~ '^[0-9]{2,5}$'$before$) then
   raise exception 'Unexpected duration literal count; no changes applied.';
  end if;
  definition:=replace(definition,$before$(ev->>'seconds') !~ '^[0-9]{2,5}$'$before$,$after$(ev->>'seconds') !~ '^[0-9]{1,5}$'$after$);
  if (length(definition)-length(replace(definition,$before$sec not between 30 and 21600$before$,'')))<>length($before$sec not between 30 and 21600$before$) then
   raise exception 'Unexpected duration literal count; no changes applied.';
  end if;
  definition:=replace(definition,$before$sec not between 30 and 21600$before$,$after$sec not between 1 and 21600$after$);
  execute definition;
 end if;
 if not exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc)='c8b66c643e11a5829096766f328f0270' and prosecdef and proconfig=array['search_path=""']::text[]) then
  raise exception 'Unexpected patched dispatcher hash; no changes applied.';
 end if;
end $patch$;
commit;
