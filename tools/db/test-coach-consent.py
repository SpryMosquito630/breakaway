#!/usr/bin/env python3
"""Synthetic consent checks in an isolated disposable PostgreSQL; no hosted DB/Auth."""
import json
import subprocess
import time
import uuid
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-consent-' + uuid.uuid4().hex[:10]
TEEN='11111111-1111-4111-8111-111111111111'
ADULT='22222222-2222-4222-8222-222222222222'
CHILD='33333333-3333-4333-8333-333333333333'
OTHER='44444444-4444-4444-8444-444444444444'
ANON='55555555-5555-4555-8555-555555555555'
UNCONF='66666666-6666-4666-8666-666666666666'
POLICY='openai-coach-saved-training-2026-12-v2'

def command(args, text=None):
    result=subprocess.run(args,input=text,text=True,capture_output=True,timeout=45)
    if result.returncode: raise RuntimeError(result.stderr or result.stdout)
    return result.stdout.strip()
def sql(text): return command(['docker','exec','-i',NAME,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres'],text)
def call(uid, expression):
    return json.loads(sql(f"set role authenticated;set request.jwt.claim.sub='{uid}';select {expression};"))
def denied(uid, expression):
    try: call(uid,expression)
    except RuntimeError: return
    raise AssertionError('Unexpectedly authorized: '+expression)
try:
    command(['docker','run','--name',NAME,'-e','POSTGRES_PASSWORD=disposable_local_only','-d','postgres:17-alpine'])
    for _ in range(60):
        if subprocess.run(['docker','exec',NAME,'pg_isready','-h','127.0.0.1'],capture_output=True,timeout=10).returncode==0: break
        time.sleep(.2)
    sql("""create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;""")
    for uid in [TEEN,ADULT,CHILD,OTHER,ANON,UNCONF]:
        sql(f"insert into auth.users values('{uid}',{'null' if uid==UNCONF else 'now()'},{'true' if uid==ANON else 'false'});")
    preflight=json.loads(sql((ROOT/'supabase/deploy/preflight_coach_consent.sql').read_text()))
    assert not preflight['schemaInstalled'] and not preflight['functionsReviewed'] and preflight['authenticatedRpcCount']==0
    sql((ROOT/'supabase/schemas/coach_consent.sql').read_text())
    assert call(TEEN,'public.coach_consent_status()')['basicAllowed'] is False
    for uid, band in [(TEEN,'13to17'),(OTHER,'13to17'),(ADULT,'adult'),(CHILD,'under13')]:
        status=call(uid,f"public.coach_register_age('{band}')")
        assert status['ageBand']==band
        assert status['basicAllowed'] is (uid==ADULT)
    denied(TEEN,"public.coach_register_age('adult')")
    denied(CHILD,"public.coach_register_age('13to17')")
    for uid in [ANON,UNCONF,'']:
        denied(uid,'public.coach_consent_status()')
    for uid in [ADULT,CHILD]: denied(uid,f"public.coach_declare_guardian_consent('{POLICY}',false,true)")
    denied(TEEN,"public.coach_declare_guardian_consent('obsolete',false,true)")
    denied(TEEN,f"public.coach_declare_guardian_consent('{POLICY}',false,false)")
    denied(TEEN,f"public.coach_declare_guardian_consent('{POLICY}',null,true)")
    first=call(TEEN,f"public.coach_declare_guardian_consent('{POLICY}',false,true)")
    assert first['basicAllowed'] and not first['savedTrainingAllowed'] and first['guardianActor']=='declared_parent_guardian'
    assert not call(OTHER,'public.coach_consent_status()')['basicAllowed']
    denied(OTHER,f"public.coach_revoke_guardian_consent('{first['grantId']}')")
    second=call(TEEN,f"public.coach_declare_guardian_consent('{POLICY}',true,true)")
    assert second['grantId']!=first['grantId'] and second['savedTrainingAllowed']
    assert sql(f"select revoked_at is not null from app_coach_consent.grants where id='{first['grantId']}';")=='t'
    revoked=call(TEEN,f"public.coach_revoke_guardian_consent('{second['grantId']}')")
    assert not revoked['basicAllowed'] and not revoked['savedTrainingAllowed'] and revoked['grantId']==second['grantId']
    for _ in range(8): call(TEEN,f"public.coach_declare_guardian_consent('{POLICY}',false,true)")
    denied(TEEN,f"public.coach_declare_guardian_consent('{POLICY}',false,true)")
    call(OTHER,f"public.coach_declare_guardian_consent('{POLICY}',true,true)")
    sql(f"update app_coach_consent.grants set expires_at=now()-interval '1 second' where user_id='{OTHER}';")
    assert not call(OTHER,'public.coach_consent_status()')['basicAllowed']
    # No direct table access, anonymous RPC execute, or exposed private schema required.
    privileges=json.loads(sql("""select jsonb_build_object('anonRpc',has_function_privilege('anon','public.coach_consent_status()','execute'),
      'directRead',has_table_privilege('authenticated','app_coach_consent.grants','select'),
      'directWrite',has_table_privilege('authenticated','app_coach_consent.ages','insert'),
      'rls',(select bool_and(relrowsecurity) from pg_class where relnamespace='app_coach_consent'::regnamespace and relkind='r'),
      'definer',(select prosecdef and proconfig=array['search_path=""'] from pg_proc where oid='app_coach_consent.dispatch(text,jsonb)'::regprocedure));"""))
    assert privileges=={'anonRpc':False,'directRead':False,'directWrite':False,'rls':True,'definer':True},privileges
    deploy=(ROOT/'supabase/deploy/coach_consent.sql').read_text()
    sql(deploy);sql(deploy)
    assert call(ADULT,'public.coach_consent_status()')['basicAllowed']
    postflight=json.loads(sql((ROOT/'supabase/deploy/verify_coach_consent.sql').read_text()))
    assert postflight=={'schemaInstalled':True,'functionsReviewed':True,'rlsTables':2,'clientTableGrants':0,'authenticatedRpcCount':4,'anonymousRpcCount':0},postflight
    sql('alter function app_coach_consent.dispatch(text,jsonb) security invoker;')
    try:
        sql(deploy)
        raise AssertionError('Security drift accepted')
    except RuntimeError as error:assert 'Unreviewed existing Coach consent functions' in str(error)
    sql('alter function app_coach_consent.dispatch(text,jsonb) security definer;')
    sql('alter table app_coach_consent.grants disable row level security;')
    try:
        sql(deploy)
        raise AssertionError('RLS drift accepted')
    except RuntimeError as error:assert 'Unreviewed existing Coach consent tables' in str(error)
    sql('alter table app_coach_consent.grants enable row level security;')
    print('PASS sticky age, declaration validation, separate scopes, ownership, replacement/revocation/expiry, rate limit, anonymous denial, RLS/grants/search_path and idempotent prepared upgrade twice')
finally:
    subprocess.run(['docker','rm','-f',NAME],capture_output=True,timeout=20)
