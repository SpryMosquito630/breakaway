#!/usr/bin/env python3
"""Test the floor-only overlay in disposable synthetic Postgres; never hosted storage."""
import concurrent.futures
import argparse
import json
import re
import subprocess
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-short-credit-' + uuid.uuid4().hex[:10]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--artifact', choices=['full','compact'], default='full')
args = parser.parse_args()

def command(args, text=None):
    result = subprocess.run(args, input=text, text=True, capture_output=True, timeout=45)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout

def sql(text):
    return command(['docker','exec','-i',NAME,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres'], text)

def metadata():
    return json.loads(sql((ROOT/'supabase/deploy/verify_short_training_credit.sql').read_text()))

def preserved_metadata():
    return sql("""select jsonb_build_object(
 'functions',(select jsonb_agg(jsonb_build_object('name',p.oid::regprocedure::text,'owner',p.proowner,'acl',p.proacl::text,'security',p.prosecdef,'config',p.proconfig,'body',case when p.proname='dispatch' then null else md5(p.prosrc) end) order by p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_breakaway_social' or p.oid='public.breakaway_social_call(text,jsonb)'::regprocedure),
 'tables',(select jsonb_agg(jsonb_build_object('name',c.relname,'owner',c.relowner,'acl',c.relacl::text,'rls',c.relrowsecurity) order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_breakaway_social' and c.relkind='r'),
 'schema',(select jsonb_build_object('owner',nspowner,'acl',nspacl::text) from pg_namespace where nspname='app_breakaway_social'),
 'constraints',(select jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid),'validated',convalidated) order by conrelid,conname) from pg_constraint where connamespace='app_breakaway_social'::regnamespace and conname<>'practice_events_seconds_check'));""")

def practice(event_id):
    return sql(f"""begin;set local role authenticated;
select set_config('request.jwt.claim.sub','82000000-0000-0000-0000-000000000002',true);
select public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','{event_id}','date','{stamp}','day','{day}','drill','sole','seconds',1))));commit;""")

try:
    command(['python3',str(ROOT/'tools/db/render-short-training-credit.py'),'--check'])
    command(['docker','run','--name',NAME,'-e','POSTGRES_PASSWORD=disposable_local_only','-d','postgres:17-alpine'])
    for _ in range(60):
        if subprocess.run(['docker','exec',NAME,'pg_isready','-h','127.0.0.1'],capture_output=True,timeout=10).returncode == 0: break
        time.sleep(.2)
    sql("""create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;""")
    desired=(ROOT/'supabase/schemas/social.sql').read_text()
    # Exact pre-floor desired state, then the real latest avatar overlay first.
    baseline=desired.replace('seconds between 1 and 21600','seconds between 30 and 21600').replace('sec not between 1 and 21600','sec not between 30 and 21600').replace("(ev->>'seconds') !~ '^[0-9]{1,5}$'", "(ev->>'seconds') !~ '^[0-9]{2,5}$'")
    sql(baseline)
    for path in ['supabase/schemas/weekly_leagues.sql','supabase/schemas/player_progress.sql','supabase/deploy/player_rating_baselines.sql','supabase/deploy/player_avatar.sql']:
        sql((ROOT/path).read_text())
    before=metadata()
    assert before['dispatcherReviewed'] and before['durationConstraintReviewed'] and before['accessReviewed']
    assert not before['dispatcherInstalled'] and not before['durationConstraintInstalled']
    preserved=preserved_metadata()
    full=(ROOT/'supabase/deploy/short_training_credit.sql').read_text()
    compact=(ROOT/'supabase/deploy/short_training_credit_compact.sql').read_text()
    deployment=compact if args.artifact=='compact' else full
    assert full.count('create or replace function')==1
    assert compact.count('create or replace function')==0
    for forbidden in ['grant ','revoke ','insert into auth.','update auth.','delete from auth.','alter owner']:
        assert forbidden not in deployment.lower(),forbidden
    old_dispatch=re.search(r'create or replace function app_breakaway_social.dispatch\(.*?end \$\$;',(ROOT/'supabase/deploy/player_avatar.sql').read_text(),re.S)[0]
    # Full and compact forms must converge from both baseline and installed state.
    sql(full)
    full_metadata=(metadata(),preserved_metadata(),sql("select pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure);"))
    sql(compact)
    assert full_metadata==(metadata(),preserved_metadata(),sql("select pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure);"))
    sql(old_dispatch+'''alter table app_breakaway_social.practice_events drop constraint practice_events_seconds_check;
alter table app_breakaway_social.practice_events add constraint practice_events_seconds_check check(seconds between 30 and 21600);''')
    # A post-execution verification failure must undo both the constraint and function delta.
    failure=compact.replace("if not exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc)='c8b66c643e11a5829096766f328f0270'", "if not exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.dispatch(text,jsonb)') and md5(prosrc)='00000000000000000000000000000000'")
    assert failure!=compact
    try:
        sql(failure)
        raise AssertionError('Forced post-patch hash failure accepted')
    except RuntimeError as e:
        assert 'Unexpected patched dispatcher hash' in str(e),str(e)
    assert metadata()==before and preserved_metadata()==preserved,'Post-patch failure did not roll back constraint and function'
    sql(compact)
    assert full_metadata==(metadata(),preserved_metadata(),sql("select pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure);"))
    sql(full)
    assert full_metadata==(metadata(),preserved_metadata(),sql("select pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure);"))
    print('PASS full/compact final metadata equivalence from old/new states and forced post-patch rollback',flush=True)
    sql(deployment)
    after=metadata()
    assert all(after[k] for k in after if k!='dispatcherHash'),after
    assert preserved==preserved_metadata(),'Another body, owner, ACL, RLS flag, schema or constraint changed'
    print('PASS avatar-first baseline, floor overlay twice, unchanged owner/ACL/RLS/invoker/helpers/schema',flush=True)
    for path in ['supabase/tests/short_training_credit.sql','supabase/tests/social_rls.sql','supabase/tests/player_avatar.sql','supabase/tests/player_progress.sql','supabase/tests/player_rating_baselines.sql','supabase/tests/weekly_leagues.sql']:
        sql((ROOT/path).read_text())
        print('PASS',path,flush=True)
    sql("""insert into auth.users values('82000000-0000-0000-0000-000000000002',now(),false);
insert into app_breakaway_social.profiles(user_id,name,handle,listed) values('82000000-0000-0000-0000-000000000002','Concurrent short','concurrent_short',true);
update app_breakaway_social.league_config set activated_at=now()-interval '1 day';""")
    stamp,day=sql("select to_char(now() at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"')||','||to_char(now() at time zone 'UTC','YYYY-MM-DD');").strip().split(',')
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        list(pool.map(practice,['same']*12))
    assert sql("select count(*)||','||min(seconds) from app_breakaway_social.practice_events;").strip()=='1,1'
    assert sql('select sum(xp) from app_breakaway_social.daily_xp;').strip()=='10'
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        list(pool.map(practice,['parallel-'+str(i) for i in range(40)]))
    assert sql('select count(*) from app_breakaway_social.practice_events;').strip()=='41'
    assert sql('select sum(xp) from app_breakaway_social.daily_xp;').strip()=='200'
    assert sql('select sum(xp) from app_breakaway_social.league_members;').strip()=='200'
    sql(deployment)
    assert sql('select count(*) from app_breakaway_social.practice_events;').strip()=='41'
    assert sql('select sum(xp) from app_breakaway_social.daily_xp;').strip()=='200'
    print('PASS concurrent short-event replay dedupe and unique-event UTC/league cap; retry preserves evidence and scores',flush=True)
    for drift,restore,error in [
        ('alter function app_breakaway_social.dispatch(text,jsonb) security invoker;','alter function app_breakaway_social.dispatch(text,jsonb) security definer;','Unreviewed social dispatcher'),
        ("alter function app_breakaway_social.dispatch(text,jsonb) set search_path='public';","alter function app_breakaway_social.dispatch(text,jsonb) set search_path='';",'Unreviewed social dispatcher'),
        ('grant select on app_breakaway_social.practice_events to authenticated;','revoke select on app_breakaway_social.practice_events from authenticated;','Unreviewed private social access'),
        ('alter table app_breakaway_social.practice_events disable row level security;','alter table app_breakaway_social.practice_events enable row level security;','Unreviewed private social access'),
        ('grant execute on function app_breakaway_social.player(uuid,uuid,boolean) to anon;','revoke execute on function app_breakaway_social.player(uuid,uuid,boolean) from anon;','Unreviewed private social access'),
        ('alter table app_breakaway_social.practice_events drop constraint practice_events_seconds_check;','alter table app_breakaway_social.practice_events add constraint practice_events_seconds_check check(seconds between 1 and 21600);','Unreviewed practice duration constraint'),
    ]:
        sql(drift)
        try:
            sql(deployment)
            raise AssertionError('Unreviewed drift accepted')
        except RuntimeError as e:
            assert error in str(e),str(e)
        sql(restore)
    sql(old_dispatch.replace('as $$','as $$\n-- unreviewed drift',1))
    try:
        sql(deployment)
        raise AssertionError('Unknown body accepted')
    except RuntimeError as e:
        assert 'Unreviewed social dispatcher' in str(e),str(e)
    assert sql('select count(*) from app_breakaway_social.practice_events;').strip()=='41'
    print('PASS unknown body, security/searchpath/table/helper/RLS/constraint drift rejected atomically',flush=True)
finally:
    subprocess.run(['docker','rm','-f',NAME],capture_output=True,timeout=20)
