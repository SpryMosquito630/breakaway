#!/usr/bin/env python3
"""Verify avatar desired state and guarded upgrade in disposable synthetic Postgres only."""
import json
import re
import subprocess
import time
import uuid
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-avatar-' + uuid.uuid4().hex[:10]
def command(args, text=None):
    result = subprocess.run(args, input=text, text=True, capture_output=True, timeout=45)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout
def sql(text):
    return command(['docker','exec','-i',NAME,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres'], text)
try:
    command(['docker','run','--name',NAME,'-e','POSTGRES_PASSWORD=disposable_local_only','-d','postgres:17-alpine'])
    for _ in range(60):
        if subprocess.run(['docker','exec',NAME,'pg_isready','-h','127.0.0.1'], capture_output=True, timeout=10).returncode == 0: break
        time.sleep(.2)
    sql("""create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;""")
    for path in ['supabase/schemas/social.sql','supabase/schemas/weekly_leagues.sql','supabase/schemas/player_progress.sql','supabase/tests/social_rls.sql','supabase/tests/player_avatar.sql']:
        sql((ROOT/path).read_text())
        print('PASS', path, flush=True)
    deployment = (ROOT/'supabase/deploy/player_avatar.sql').read_text()
    sql(deployment)
    sql(deployment)
    checks = json.loads(sql((ROOT/'supabase/deploy/verify_player_avatar.sql').read_text()))
    assert checks['dispatcherInstalled'] and checks['playerInstalled'] and checks['avatarColumn'] and checks['avatarConstraint'] and checks['profileRls'] and checks['authenticatedRpc'] and checks['authenticatedDispatch']
    assert not checks['clientProfilePrivileges'] and not checks['clientPrivateHelperPrivileges'] and not checks['anonymousRpc'] and not checks['anonymousDispatch']
    print('PASS idempotent upgrade and unchanged access boundaries', flush=True)
    # Revert only this new feature to the checked-in reviewed progress baseline.
    old = (ROOT/'supabase/deploy/player_progress.sql').read_text()
    old_dispatch = re.search(r'create or replace function app_breakaway_social.dispatch\(.*?end \$\$;', old, re.S)[0]
    desired = (ROOT/'supabase/schemas/social.sql').read_text()
    old_player = re.search(r'create function app_breakaway_social.player\(.*?\$\$;', desired, re.S)[0].replace('create function ', 'create or replace function ', 1).replace('coalesce(p.avatar_seed,p.user_id::text)', 'p.user_id')
    sql(old_dispatch + '\n' + old_player + '\nalter table app_breakaway_social.profiles drop column avatar_seed;')
    pre = json.loads(sql((ROOT/'supabase/deploy/preflight_player_avatar.sql').read_text()))
    assert pre['dispatcherReviewed'] and pre['playerReviewed'] and not pre['avatarColumn']
    sql(deployment)
    sql((ROOT/'supabase/tests/player_avatar.sql').read_text())
    print('PASS reviewed-baseline upgrade and target/owner/block/validation fixtures', flush=True)
    for mutation, restore, error_text in [
        ('alter function app_breakaway_social.dispatch(text,jsonb) security invoker;', 'alter function app_breakaway_social.dispatch(text,jsonb) security definer;', 'Unreviewed social dispatcher'),
        ('grant select on app_breakaway_social.profiles to authenticated;', 'revoke select on app_breakaway_social.profiles from authenticated;', 'Unreviewed profile storage permissions'),
        ('alter table app_breakaway_social.profiles drop constraint breakaway_avatar_preset;', "alter table app_breakaway_social.profiles add constraint breakaway_avatar_preset check(avatar_seed is null or avatar_seed ~ '^ba1:[0-5]:[0-5]:[0-5]$');", 'Unreviewed avatar constraint'),
    ]:
        sql(mutation)
        try:
            sql(deployment)
            raise AssertionError('Security drift accepted')
        except RuntimeError as error:
            assert error_text in str(error), str(error)
        sql(restore)
    print('PASS drift rejection for dispatcher, private grants and preset constraint', flush=True)
finally:
    subprocess.run(['docker','rm','-f',NAME], capture_output=True, timeout=20)
