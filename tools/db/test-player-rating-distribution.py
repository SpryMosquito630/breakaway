#!/usr/bin/env python3
"""Exercise the baseline-only function upgrade in disposable Postgres; never hosted data."""
import json
import re
import subprocess
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-rating-distribution-' + uuid.uuid4().hex[:10]

def command(args, text=None):
    result = subprocess.run(args, input=text, text=True, capture_output=True, timeout=45)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout

def sql(text):
    return command(['docker','exec','-i',NAME,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres'],text)

def metadata():
    return json.loads(sql((ROOT/'supabase/deploy/verify_player_rating_distribution.sql').read_text()))

def immutable_metadata():
    # No records: prove every owner/ACL/security setting, other helper body and table flag survives.
    return sql("""select jsonb_build_object(
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'owner',p.proowner,'acl',p.proacl::text,'security',p.prosecdef,'config',p.proconfig,'body',case when p.proname='publish_progress' then null else md5(p.prosrc) end) order by p.proname,p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_breakaway_social'),
 'tables',(select jsonb_agg(jsonb_build_object('name',c.relname,'owner',c.relowner,'acl',c.relacl::text,'rls',c.relrowsecurity) order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relkind='r'));""")

try:
    command(['docker','run','--name',NAME,'-e','POSTGRES_PASSWORD=disposable_local_only','-d','postgres:17-alpine'])
    for _ in range(60):
        if subprocess.run(['docker','exec',NAME,'pg_isready','-h','127.0.0.1'],capture_output=True,timeout=10).returncode == 0:
            break
        time.sleep(.2)
    sql("""create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;""")
    for path in ['supabase/schemas/social.sql','supabase/schemas/weekly_leagues.sql','supabase/schemas/player_progress.sql']:
        sql((ROOT/path).read_text())
        print('PASS bootstrap',path,flush=True)
    contract=(ROOT/'supabase/tests/player_rating_distribution.sql').read_text()
    sql(contract)
    sql(re.search(r'create or replace function app_breakaway_social\.publish_progress\(.*?end \$\$;', (ROOT/'supabase/deploy/player_rating_baselines.sql').read_text(), re.S)[0])
    try:
        sql(contract)
        raise AssertionError('Reviewed old baseline unexpectedly accepted new20 card')
    except RuntimeError as error:
        assert 'Invalid player card' in str(error),str(error)
    before=metadata()
    assert before['distributionReviewed'] and not before['distributionInstalled']
    immutable=immutable_metadata()
    deployment=(ROOT/'supabase/deploy/player_rating_distribution.sql').read_text()
    assert deployment.lower().count('create or replace function') == 1
    assert 'create or replace function app_breakaway_social.publish_progress' in deployment
    for forbidden in ['alter table','grant ','revoke ','create table','create or replace function app_breakaway_social.dispatch']:
        assert forbidden not in deployment.lower(),forbidden
    sql(deployment)
    sql(deployment)
    after=metadata()
    assert after['distributionReviewed'] and after['distributionInstalled'] and after['publicationStorageRls']
    assert not after['clientTablePrivileges'] and not after['clientHelperPrivileges']
    assert immutable_metadata()==immutable,'Upgrade changed another body, owner, ACL, security, search path, or table flag'
    sql(contract)
    sql((ROOT/'supabase/tests/player_progress.sql').read_text())
    sql((ROOT/'supabase/tests/player_rating_baselines.sql').read_text())
    print('PASS distribution20/30/40/50, measured zero, legacy compatibility, malformed rejection, idempotent upgrade and unchanged ACL/owner/dispatcher',flush=True)
    for drift, restore in [
        ('alter function app_breakaway_social.publish_progress(uuid,jsonb) security definer;', 'alter function app_breakaway_social.publish_progress(uuid,jsonb) security invoker;'),
        ("alter function app_breakaway_social.publish_progress(uuid,jsonb) set search_path='public';", "alter function app_breakaway_social.publish_progress(uuid,jsonb) set search_path='';"),
        ('grant execute on function app_breakaway_social.publish_progress(uuid,jsonb) to anon;', 'revoke execute on function app_breakaway_social.publish_progress(uuid,jsonb) from anon;'),
        ('alter table app_breakaway_social.progress_publications disable row level security;', 'alter table app_breakaway_social.progress_publications enable row level security;'),
    ]:
        sql(drift)
        try:
            sql(deployment)
            raise AssertionError('Unreviewed function/access drift accepted')
        except RuntimeError as error:
            assert 'Unreviewed' in str(error),str(error)
        sql(restore)
    unknown=(ROOT/'tools/db/fixtures/publish-progress-starting50.sql').read_text().replace('as $$','as $$\n-- unreviewed drift',1)
    sql(unknown)
    assert not metadata()['distributionReviewed']
    try:
        sql(deployment)
        raise AssertionError('Unknown function body accepted')
    except RuntimeError as error:
        assert 'Unreviewed publish_progress baseline' in str(error),str(error)
    print('PASS security/searchpath/permission/RLS/body drift rejected before replacement',flush=True)
finally:
    subprocess.run(['docker','rm','-f',NAME],capture_output=True,timeout=20)
