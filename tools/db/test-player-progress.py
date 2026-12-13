#!/usr/bin/env python3
"""Run synthetic fixtures in an isolated disposable Postgres; never hosted storage."""
import re
import json
import subprocess
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-progress-' + uuid.uuid4().hex[:10]

def command(args, text=None):
    result = subprocess.run(args, input=text, text=True, capture_output=True, timeout=45)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout

def sql(text):
    return command(['docker','exec','-i',NAME,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres'],text)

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
    for path in ['supabase/schemas/social.sql','supabase/schemas/weekly_leagues.sql','supabase/schemas/player_progress.sql','supabase/tests/social_rls.sql','supabase/tests/weekly_leagues.sql','supabase/tests/player_progress.sql']:
        sql((ROOT/path).read_text())
        print('PASS',path,flush=True)
    deployment=(ROOT/'supabase/deploy/player_progress.sql').read_text()
    # This historical deploy predates both avatar dispatch and variable starting ratings.
    # Exercise its exact reviewed baseline, then apply later function-only overlays below.
    historical_dispatch=re.search(r'create or replace function app_breakaway_social.dispatch\(.*?end \$\$;',deployment,re.S)[0]
    sql(historical_dispatch)
    sql((ROOT/'tools/db/fixtures/publish-progress-starting50.sql').read_text())
    preflight=json.loads(sql((ROOT/'supabase/deploy/preflight_player_progress.sql').read_text()))
    assert preflight['dispatcherReviewed'] and preflight['publicationStorageRls']
    assert preflight['publicationClientTablePrivileges']==0 and preflight['publicationClientHelperPrivileges']==0
    sql(deployment)
    sql(deployment)
    postflight=json.loads(sql((ROOT/'supabase/deploy/verify_player_progress.sql').read_text()))
    assert postflight['dispatcherInstalled'] and postflight['authenticatedRpc'] and not postflight['anonymousRpc']
    assert all(postflight[name+'Installed'] for name in ['progress_track_levels','publish_progress','player_progress'])
    print('PASS idempotent upgrade twice',flush=True)
    sql('alter function app_breakaway_social.dispatch(text,jsonb) security invoker;')
    try:
        sql(deployment)
        raise AssertionError('Dispatcher security drift accepted')
    except RuntimeError as error:
        assert 'Unreviewed social dispatcher' in str(error),str(error)
    sql('alter function app_breakaway_social.dispatch(text,jsonb) security definer;')
    sql('alter function app_breakaway_social.player_progress(uuid,uuid) security definer;')
    try:
        sql(deployment)
        raise AssertionError('Helper security drift accepted')
    except RuntimeError as error:
        assert 'Unreviewed player_progress helper' in str(error),str(error)
    sql('alter function app_breakaway_social.player_progress(uuid,uuid) security invoker;')
    # Upgrade from the reviewed already deployed dispatcher, with no new table/helpers.
    baseline=(ROOT/'supabase/deploy/weekly_leagues.sql').read_text()
    old_dispatch=re.search(r'create or replace function app_breakaway_social.dispatch\(.*?end \$\$;',baseline,re.S)[0]
    sql(old_dispatch)
    sql('drop table app_breakaway_social.progress_publications;drop function app_breakaway_social.progress_track_levels();drop function app_breakaway_social.publish_progress(uuid,jsonb);drop function app_breakaway_social.player_progress(uuid,uuid);')
    preflight=json.loads(sql((ROOT/'supabase/deploy/preflight_player_progress.sql').read_text()))
    assert preflight['dispatcherReviewed'] and not preflight['dispatcherInstalled'] and not preflight['publicationStorageExists']
    sql(deployment)
    sql((ROOT/'supabase/tests/player_progress.sql').read_text())
    sql((ROOT/'supabase/deploy/player_rating_baselines.sql').read_text())
    sql((ROOT/'supabase/tests/player_rating_baselines.sql').read_text())
    print('PASS reviewed-baseline upgrade, security drift rejection and post-upgrade fixtures',flush=True)
    print('PASS historical player-progress bootstrap followed by rating-baseline overlay',flush=True)
finally:
    subprocess.run(['docker','rm','-f',NAME],capture_output=True,timeout=20)
