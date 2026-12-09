#!/usr/bin/env python3
"""Render the additive, retryable hosted query from reviewed declarative desired state."""
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
league = (ROOT / 'supabase/schemas/weekly_leagues.sql').read_text()
league = league.replace('create table ', 'create table if not exists ').replace('create index ', 'create index if not exists ').replace('create function ', 'create or replace function ')
league = league.replace('values(true);', 'values(true) on conflict(singleton) do nothing;')
social = (ROOT / 'supabase/schemas/social.sql').read_text()
dispatch = social[social.index('create function app_breakaway_social.dispatch('):social.index('revoke all on all functions in schema app_breakaway_social')]
dispatch = dispatch.replace('create function ', 'create or replace function ', 1)
output = """-- Generated from supabase/schemas/{social,weekly_leagues}.sql by tools/db/render-weekly-leagues.py.
-- Additive existing-social upgrade; retries preserve feature activation and all account/training data.
begin;
select pg_advisory_xact_lock(772412409018::bigint);
do $guard$ begin
 if md5(pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure)) not in ('f471929603d0562a6f40c68f536c9f37','3388e36606cde19de45af9ba23725035') then
  raise exception 'Existing social dispatcher differs from reviewed baseline; no changes applied.';
 end if;
end $guard$;
""" + league + '\n' + dispatch + """\nrevoke all on function app_breakaway_social.dispatch(text,jsonb) from public,anon;
grant execute on function app_breakaway_social.dispatch(text,jsonb) to authenticated;
commit;
"""
(ROOT / 'supabase/deploy').mkdir(exist_ok=True)
(ROOT / 'supabase/deploy/weekly_leagues.sql').write_text(output)
print('Rendered supabase/deploy/weekly_leagues.sql')
