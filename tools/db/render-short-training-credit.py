#!/usr/bin/env python3
"""Render the declarative duration-floor delta after avatar. No database connection."""
import argparse
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Verify generated files without writing')
args = parser.parse_args()

def dispatch(source):
    return re.search(r'create (?:or replace )?function app_breakaway_social\.dispatch\(.*?end \$\$;', source, re.S)[0]

def digest(declaration):
    return hashlib.md5(re.search(r'as \$\$(.*?)\$\$;', declaration, re.S)[1].encode()).hexdigest()

old = dispatch((ROOT / 'supabase/deploy/player_avatar.sql').read_text())
new = dispatch((ROOT / 'supabase/schemas/social.sql').read_text()).replace('create function ', 'create or replace function ', 1)
replacements = [("(ev->>'seconds') !~ '^[0-9]{2,5}$'", "(ev->>'seconds') !~ '^[0-9]{1,5}$'"),
                ('sec not between 30 and 21600', 'sec not between 1 and 21600')]
expected = old
for before, after in replacements:
    assert expected.count(before) == 1, before
    expected = expected.replace(before, after)
assert new == expected, 'Desired dispatcher differs from reviewed avatar baseline beyond duration validation'
assert 'seconds integer not null check(seconds between 1 and 21600)' in (ROOT / 'supabase/schemas/social.sql').read_text()
old_hash, new_hash = digest(old), digest(new)
signature = 'app_breakaway_social.dispatch(text,jsonb)'
constraint = 'practice_events_seconds_check'
old_check = 'CHECK (((seconds >= 30) AND (seconds <= 21600)))'
new_check = 'CHECK (((seconds >= 1) AND (seconds <= 21600)))'
reviewed = f"exists(select 1 from pg_proc where oid=to_regprocedure('{signature}') and md5(prosrc) in ('{old_hash}','{new_hash}') and prosecdef and proconfig=array['search_path=\"\"']::text[])"
installed = f"exists(select 1 from pg_proc where oid=to_regprocedure('{signature}') and md5(prosrc)='{new_hash}' and prosecdef and proconfig=array['search_path=\"\"']::text[])"
constraint_reviewed = f"exists(select 1 from pg_constraint where conrelid=to_regclass('app_breakaway_social.practice_events') and conname='{constraint}' and contype='c' and convalidated and pg_get_constraintdef(oid) in ('{old_check}','{new_check}'))"
constraint_installed = f"exists(select 1 from pg_constraint where conrelid=to_regclass('app_breakaway_social.practice_events') and conname='{constraint}' and contype='c' and convalidated and pg_get_constraintdef(oid)='{new_check}')"
private_storage = """not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='app_breakaway_social' and c.relkind='r'
 and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')))"""
private_helpers = f"""not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='app_breakaway_social' and p.oid<>to_regprocedure('{signature}')
 and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE')))"""
access = f"""({private_storage}) and ({private_helpers})
 and has_schema_privilege('authenticated','app_breakaway_social','USAGE')
 and not has_schema_privilege('anon','app_breakaway_social','USAGE')
 and not has_schema_privilege('authenticated','app_breakaway_social','CREATE')
 and not has_schema_privilege('anon','app_breakaway_social','CREATE')
 and has_function_privilege('authenticated','{signature}','EXECUTE')
 and not has_function_privilege('anon','{signature}','EXECUTE')
 and has_function_privilege('authenticated','public.breakaway_social_call(text,jsonb)','EXECUTE')
 and not has_function_privilege('anon','public.breakaway_social_call(text,jsonb)','EXECUTE')
 and exists(select 1 from pg_proc where oid=to_regprocedure('public.breakaway_social_call(text,jsonb)') and not prosecdef and proconfig=array['search_path=\"\"']::text[])"""
output = f"""-- Generated from declarative desired state by tools/db/render-short-training-credit.py.
-- Apply only after the reviewed avatar overlay. No records, grants, owners or other functions change.
-- Preserves auth.uid(), immutable dedupe, account lock, XP formula and UTC/league caps.
begin;
set local lock_timeout='10s';
lock table app_breakaway_social.practice_events in access exclusive mode;
do $guard$ begin
 if not {reviewed} then
  raise exception 'Unreviewed social dispatcher; no changes applied.';
 end if;
 if not {constraint_reviewed} then
  raise exception 'Unreviewed practice duration constraint; no changes applied.';
 end if;
 if not ({access}) then
  raise exception 'Unreviewed private social access; no changes applied.';
 end if;
end $guard$;
do $constraint$ begin
 if not {constraint_installed} then
  alter table app_breakaway_social.practice_events drop constraint {constraint};
  alter table app_breakaway_social.practice_events add constraint {constraint} check(seconds between 1 and 21600);
 end if;
end $constraint$;
""" + new + '\ncommit;\n'
metadata = f"""-- Read-only catalog metadata. No accounts, identities, event records or summaries.
select jsonb_build_object(
 'dispatcherHash',(select md5(prosrc) from pg_proc where oid=to_regprocedure('{signature}')),
 'dispatcherReviewed',{reviewed},
 'dispatcherInstalled',{installed},
 'durationConstraintReviewed',{constraint_reviewed},
 'durationConstraintInstalled',{constraint_installed},
 'privateStorageAndRls',{private_storage},
 'privateHelpers',{private_helpers},
 'accessReviewed',({access})
) as short_training_credit_metadata;
"""
compact_body = f"""do $patch$
declare definition text;
begin
 select pg_get_functiondef(oid) into definition from pg_proc
 where oid=to_regprocedure('{signature}') and md5(prosrc)='{old_hash}';
 if found then
"""
for before, after in replacements:
    compact_body += f"""  if (length(definition)-length(replace(definition,$before${before}$before$,'')))<>length($before${before}$before$) then
   raise exception 'Unexpected duration literal count; no changes applied.';
  end if;
  definition:=replace(definition,$before${before}$before$,$after${after}$after$);
"""
compact_body += f"""  execute definition;
 end if;
 if not {installed} then
  raise exception 'Unexpected patched dispatcher hash; no changes applied.';
 end if;
end $patch$;
commit;
"""
compact = output.removesuffix(new + '\ncommit;\n') + compact_body
files = {'short_training_credit.sql': output, 'short_training_credit_compact.sql': compact,
         'preflight_short_training_credit.sql': metadata, 'verify_short_training_credit.sql': metadata}
for name, contents in files.items():
    path = ROOT / 'supabase/deploy' / name
    if args.check:
        assert path.read_text() == contents, f'Stale generated file: {path}'
    else:
        path.write_text(contents)
print('Short training dispatcher MD5:', old_hash, '->', new_hash)
print('Overlay SHA-256:', hashlib.sha256(output.encode()).hexdigest())
print('Compact overlay SHA-256:', hashlib.sha256(compact.encode()).hexdigest())
