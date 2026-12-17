#!/usr/bin/env python3
"""Disposable local Postgres only. Synthetic cascade/session/privilege matrix."""
import json
from pathlib import Path
import subprocess
import time
import uuid
ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-deletion-' + uuid.uuid4().hex[:10]
A = '90000000-0000-4000-8000-000000000001'
B = '90000000-0000-4000-8000-000000000002'
S = '90000000-0000-4000-8000-000000000003'
def run(args, value=None):
    result = subprocess.run(args, input=value, text=True, capture_output=True, timeout=45)
    if result.returncode: raise RuntimeError(result.stderr or result.stdout)
    return result.stdout.strip()
def sql(value): return run(['docker','exec','-i',NAME,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres'],value)
try:
    run(['docker','run','--name',NAME,'-e','POSTGRES_PASSWORD=disposable_local_only','-d','postgres:17-alpine'])
    for _ in range(60):
        if subprocess.run(['docker','exec',NAME,'pg_isready','-h','127.0.0.1'],capture_output=True,timeout=10).returncode == 0: break
        time.sleep(.2)
    sql('''create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,created_at timestamptz);
create table storage.objects(id uuid primary key,owner_id text);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth,storage to service_role; grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;''')
    for path in ['social.sql','weekly_leagues.sql','coach_consent.sql','connected.sql','player_progress.sql']:
        sql((ROOT/'supabase/schemas'/path).read_text())
    schema = (ROOT/'supabase/schemas/account_deletion.sql').read_text()
    sql('begin;'+schema+'commit;'); sql('begin;'+schema+'commit;')
    privileges = json.loads(sql("""select jsonb_build_object(
'anon',has_function_privilege('anon','public.account_deletion_session(uuid,uuid)','execute'),
'authenticated',has_function_privilege('authenticated','public.account_deletion_session(uuid,uuid)','execute'),
'service',has_function_privilege('service_role','public.account_deletion_session(uuid,uuid)','execute'),
'definer',(select prosecdef from pg_proc where oid='public.account_deletion_session(uuid,uuid)'::regprocedure));"""))
    assert privileges == {'anon':False,'authenticated':False,'service':True,'definer':False}, privileges
    sql(f"insert into auth.users values('{A}',now(),false),('{B}',now(),false); insert into auth.sessions values('{S}','{A}',now());")
    def check(uid=A): return json.loads(sql(f"set role service_role; select public.account_deletion_session('{uid}','{S}'); reset role;"))
    assert check() == {'active':True,'recent':True,'hasStorage':False}
    assert check(B)['active'] is False
    sql(f"update auth.sessions set created_at=now()-interval '11 minutes' where id='{S}';")
    assert check()['recent'] is False
    sql(f"insert into storage.objects values(gen_random_uuid(),'{A}');")
    assert check()['hasStorage'] is True
    sql(f"delete from storage.objects; insert into app_breakaway_social.profiles(user_id,name,handle,listed) values('{A}','Synthetic A','fixture_a',true),('{B}','Synthetic B','fixture_b',true);")
    sql(f"""insert into app_coach_consent.ages(user_id,age_band) values('{A}','adult'),('{B}','adult');
insert into app_coach_consent.grants(user_id,policy_version,actor,include_saved_training) values('{A}','synthetic','declared_parent_guardian',false);
insert into public.training_backups(user_id,revision,payload) values('{A}',1,'{{"version":1}}');
insert into app_breakaway_social.league_cohorts(id,week_start,tier,ordinal) values('{S}',current_date,1,1);
insert into app_breakaway_social.league_members(id,cohort_id,user_id,week_start) values('{A}','{S}','{A}',current_date),('{B}','{S}','{B}',current_date);
insert into app_breakaway_social.league_results(member_id,rank,participant_count,xp,next_tier,outcome,podium) values('{A}',1,2,10,2,'promoted',true),('{B}',2,2,5,2,'promoted',true);
delete from auth.users where id='{A}';""")
    assert check()['active'] is False
    counts=json.loads(sql("""select jsonb_build_object('users',(select count(*) from auth.users),'sessions',(select count(*) from auth.sessions),'profiles',(select count(*) from app_breakaway_social.profiles),'members',(select count(*) from app_breakaway_social.league_members),'results',(select count(*) from app_breakaway_social.league_results),'ages',(select count(*) from app_coach_consent.ages),'grants',(select count(*) from app_coach_consent.grants),'backups',(select count(*) from public.training_backups));"""))
    assert counts == {'users':1,'sessions':0,'profiles':1,'members':1,'results':1,'ages':1,'grants':0,'backups':0},counts
    print('PASS: SQL session freshness/revocation, cross-account denial, storage preflight, invoker-only grants, idempotent schema and personal-data cascade preserving other player')
finally:
    subprocess.run(['docker','rm','-f',NAME],capture_output=True,timeout=30)
