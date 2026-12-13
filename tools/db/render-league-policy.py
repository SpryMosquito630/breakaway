#!/usr/bin/env python3
"""Render a function-only 15-player upgrade from declarative state; never connects."""
import hashlib
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
SIGNATURES = {
    'league_settle': 'date',
    'league_credit': 'uuid,timestamp with time zone,integer',
    'league_view': 'uuid',
}

def functions(source):
    return {m[1]: (m[0], m[2]) for m in re.finditer(
        r'create function app_breakaway_social\.(league_\w+)\([^;]+?as \$\$(.*?)\$\$;', source, re.S)}

def digest(body):
    return hashlib.md5(body.encode()).hexdigest()

old = functions((ROOT / 'supabase/tests/fixtures/weekly_leagues_before_fifteen_player_policy.sql').read_text())
new = functions((ROOT / 'supabase/schemas/weekly_leagues.sql').read_text())
social = (ROOT / 'supabase/schemas/social.sql').read_text()
dispatch_body = re.search(r'create function app_breakaway_social.dispatch\(.*?as \$\$(.*?)\$\$;', social, re.S)[1]
dispatch_check = f"exists(select 1 from pg_proc where oid='app_breakaway_social.dispatch(text,jsonb)'::regprocedure and md5(prosrc)='{digest(dispatch_body)}' and prosecdef and proconfig=array['search_path=\"\"']::text[])"
checks, installed, guards = [], [], []
for name, args in SIGNATURES.items():
    signature = f'app_breakaway_social.{name}({args})'
    hashes = ','.join(f"'{h}'" for h in sorted({digest(f[name][1]) for f in (old, new)}))
    expression = f"exists(select 1 from pg_proc where oid='{signature}'::regprocedure and md5(prosrc) in ({hashes}) and not prosecdef and proconfig=array['search_path=\"\"']::text[])"
    checks.append(f" '{name}Reviewed',{expression}")
    installed.append(f" '{name}Installed',exists(select 1 from pg_proc where oid='{signature}'::regprocedure and md5(prosrc)='{digest(new[name][1])}' and not prosecdef and proconfig=array['search_path=\"\"']::text[])")
    guards.append(f" if not {expression} then raise exception 'Unreviewed {name} definition or security configuration; no changes applied.';end if;")

oversized = "(select count(*) from (select c.id from app_breakaway_social.league_cohorts c join app_breakaway_social.league_members m on m.cohort_id=c.id where c.settled_at is null group by c.id having count(*)>15) oversized)"
tables = "c.relname in('league_config','league_tiers','league_cohorts','league_members','league_results')"
metadata = f""" 'dispatcherReviewed',{dispatch_check},
 'privateLeagueTables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and {tables} and c.relrowsecurity),
 'clientTablePrivileges',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and {tables} and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'))),
 'clientHelperPrivileges',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_breakaway_social' and p.proname in('league_credit','league_settle','league_view') and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
 'authenticatedRpc',has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'anonymousRpc',has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE'),
 'oversizedOpenCohorts',{oversized},
 'cohorts',(select count(*) from app_breakaway_social.league_cohorts),
 'members',(select count(*) from app_breakaway_social.league_members),
 'leagueXp',(select coalesce(sum(xp),0) from app_breakaway_social.league_members),
 'results',(select count(*) from app_breakaway_social.league_results),
 'podiums',(select count(*) from app_breakaway_social.league_results where podium),
 'activatedAt',(select activated_at from app_breakaway_social.league_config where singleton),
 'authCount',(select count(*) from auth.users),
 'profileCount',(select count(*) from app_breakaway_social.profiles),
 'practiceEventCount',(select count(*) from app_breakaway_social.practice_events),
"""
header = f"""-- Generated from declarative desired state by tools/db/render-league-policy.py.
-- PREPARED ONLY. Function-only policy upgrade. Never replaces the social dispatcher.
-- Requires preflight_league_policy.sql against the intended project; oversized open
-- cohorts abort atomically for separate review, never shuffled or truncated.
begin;
set local lock_timeout='10s';
select pg_advisory_xact_lock(772412409018::bigint);
lock table app_breakaway_social.league_cohorts,app_breakaway_social.league_members in share row exclusive mode;
do $guard$ begin
 if not {dispatch_check} then raise exception 'Unreviewed social dispatcher; no changes applied.';end if;
 if {oversized}<>0 then raise exception 'Open cohort exceeds 15; review preservation plan before upgrade. No changes applied.';end if;
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and {tables} and c.relrowsecurity)<>5
 or exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and {tables} and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then
  raise exception 'Unreviewed league storage privileges; no changes applied.';
 end if;
"""
output = header + '\n'.join(guards) + '\nend $guard$;\n'
output += '\n'.join(new[name][0].replace('create function ', 'create or replace function ', 1) for name in SIGNATURES)
output += '\nrevoke all on function app_breakaway_social.league_settle(date),app_breakaway_social.league_credit(uuid,timestamptz,integer),app_breakaway_social.league_view(uuid) from public,anon,authenticated;\ncommit;\n'
(ROOT / 'supabase/deploy/league_policy.sql').write_text(output)
for filename, expressions, alias in [('preflight_league_policy.sql', checks, 'league_policy_preflight'), ('verify_league_policy.sql', installed, 'league_policy_postflight')]:
    query = '-- Read-only aggregate inventory; no identities, credentials, events or private content.\nselect jsonb_build_object(\n' + metadata + ',\n'.join(expressions) + f'\n) as {alias};\n'
    (ROOT / 'supabase/deploy' / filename).write_text(query)
print('Rendered 15-player policy upgrade; SHA-256', hashlib.sha256(output.encode()).hexdigest())
