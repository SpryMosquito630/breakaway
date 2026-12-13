#!/usr/bin/env python3
"""Prepare a guarded source-only upgrade. Never connects to a database."""
import hashlib
import re
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
source = (ROOT / 'supabase/schemas/player_progress.sql').read_text()
canonical = json.loads(subprocess.check_output([
    str(ROOT / 'node_modules/.bin/tsx'), '-e',
    'import {allAchievementTracks} from "./src/social/achievementTracks";console.log(JSON.stringify(Object.fromEntries(allAchievementTracks.map(t=>[t.id,t.targets.length]))))',
], cwd=ROOT, text=True))
declared = json.loads(re.search(r"select '(\{[^\n]+\})'::jsonb", source)[1])
if canonical != declared:
    raise SystemExit('Canonical achievement registry drift: update desired state before rendering.')
social = (ROOT / 'supabase/schemas/social.sql').read_text()
dispatch = social[social.index('create function app_breakaway_social.dispatch('):social.index('revoke all on all functions in schema app_breakaway_social')]
digest = hashlib.md5(re.search(r'as \$\$(.*?)\$\$;', dispatch, re.S)[1].encode()).hexdigest()
helpers = list(re.finditer(r'create function app_breakaway_social\.(\w+)\((.*?)\) returns.*?as \$\$(.*?)\$\$;', source, re.S))
# Reviewed deployed baseline, extracted from the unchanged weekly-league bootstrap.
baseline = (ROOT / 'supabase/deploy/weekly_leagues.sql').read_text()
old_body = re.search(r'create or replace function app_breakaway_social.dispatch\(.*?as \$\$(.*?)\$\$;', baseline, re.S)[1]
old_digest = hashlib.md5(old_body.encode()).hexdigest()
guards = f"""-- Generated from declarative desired state by tools/db/render-player-progress.py.
-- PREPARED ONLY. Review access-model expansion before applying to the intended project.
begin;
set local lock_timeout='10s';
do $guard$ begin
 if not exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure
  and md5(prosrc) in ('{old_digest}','{digest}') and prosecdef and proconfig=array['search_path=\"\"']::text[]) then
  raise exception 'Unreviewed social dispatcher; no changes applied.';
 end if;
 if to_regclass('app_breakaway_social.progress_publications') is not null then
  if not exists(select 1 from pg_class where oid='app_breakaway_social.progress_publications'::regclass and relrowsecurity)
   or has_table_privilege('anon','app_breakaway_social.progress_publications','SELECT,INSERT,UPDATE,DELETE')
   or has_table_privilege('authenticated','app_breakaway_social.progress_publications','SELECT,INSERT,UPDATE,DELETE') then
   raise exception 'Unreviewed progress storage privileges; no changes applied.';
  end if;
 end if;
"""
for match in helpers:
    name, args, body = match[1], match[2], match[3]
    signature = 'app_breakaway_social.' + name + '(' + ','.join(arg.strip().split()[-1] for arg in args.split(',') if arg.strip()) + ')'
    # Parameter declarations are name/type pairs (the generated helpers use simple types).
    body_hash = hashlib.md5(body.encode()).hexdigest()
    guards += f""" if to_regprocedure('{signature}') is not null and not exists(select 1 from pg_proc where oid=to_regprocedure('{signature}') and md5(prosrc)='{body_hash}' and not prosecdef and proconfig=array['search_path=\"\"']::text[]) then
  raise exception 'Unreviewed {name} helper; no changes applied.';
 end if;
"""
guards += 'end $guard$;\n'
output = guards + source.replace('create table ', 'create table if not exists ', 1).replace('create function ', 'create or replace function ')
output += '\n' + dispatch.replace('create function ', 'create or replace function ', 1)
output += '\ncommit;\n'
(ROOT / 'supabase/deploy/player_progress.sql').write_text(output)
helper_checks = []
for match in helpers:
    name, args, body = match[1], match[2], match[3]
    signature = 'app_breakaway_social.' + name + '(' + ','.join(arg.strip().split()[-1] for arg in args.split(',') if arg.strip()) + ')'
    body_hash = hashlib.md5(body.encode()).hexdigest()
    helper_checks.append(f" '{name}Installed',exists(select 1 from pg_proc where oid=to_regprocedure('{signature}') and md5(prosrc)='{body_hash}' and not prosecdef and proconfig=array['search_path=\"\"']::text[])")
metadata = f"""-- Read-only aggregate metadata. No identities, emails, JWTs, summaries or private records.
select jsonb_build_object(
 'dispatcherReviewed',exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc) in ('{old_digest}','{digest}') and prosecdef and proconfig=array['search_path=\"\"']::text[]),
 'dispatcherInstalled',exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc)='{digest}' and prosecdef and proconfig=array['search_path=\"\"']::text[]),
 'publicationStorageExists',to_regclass('app_breakaway_social.progress_publications') is not null,
 'publicationStorageRls',exists(select 1 from pg_class where oid=to_regclass('app_breakaway_social.progress_publications') and relrowsecurity),
 'publicationClientTablePrivileges',(select count(*) from pg_class where oid=to_regclass('app_breakaway_social.progress_publications') and (has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE'))),
 'publicationClientHelperPrivileges',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_breakaway_social' and p.proname in('progress_track_levels','publish_progress','player_progress') and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
 'authenticatedRpc',has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'anonymousRpc',has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'profileCount',(select count(*) from app_breakaway_social.profiles),
 'practiceCount',(select count(*) from app_breakaway_social.practice_events),
 'dailyXpRows',(select count(*) from app_breakaway_social.daily_xp),
 'cohortCount',(select count(*) from app_breakaway_social.league_cohorts),
 'memberCount',(select count(*) from app_breakaway_social.league_members),
 'resultCount',(select count(*) from app_breakaway_social.league_results),
""" + ',\n'.join(helper_checks) + '\n) as player_progress_preflight;\n'
(ROOT / 'supabase/deploy/preflight_player_progress.sql').write_text(metadata)
postflight = metadata.replace('\n) as player_progress_preflight;', ",\n 'publicationCount',(select count(*) from app_breakaway_social.progress_publications)\n) as player_progress_postflight;")
(ROOT / 'supabase/deploy/verify_player_progress.sql').write_text(postflight)
print('Rendered source-only player progress upgrade; SHA-256', hashlib.sha256(output.encode()).hexdigest())
