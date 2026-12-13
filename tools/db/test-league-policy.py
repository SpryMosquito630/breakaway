#!/usr/bin/env python3
"""Disposable synthetic Postgres only. Never reads credentials or calls hosted services."""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import time
import uuid

ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-league-policy-' + uuid.uuid4().hex[:10]

def command(args, text=None):
    result = subprocess.run(args, input=text, text=True, capture_output=True, timeout=45)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout

def sql(text):
    return command(['docker', 'exec', '-i', NAME, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'], text)

def apply(path):
    return sql((ROOT / path).read_text())

def snapshot():
    return json.loads(sql("""select jsonb_build_object(
      'members',(select jsonb_agg(to_jsonb(m) order by id) from app_breakaway_social.league_members m),
      'results',(select jsonb_agg(to_jsonb(r) order by member_id) from app_breakaway_social.league_results r),
      'cohorts',(select jsonb_agg(to_jsonb(c) order by id) from app_breakaway_social.league_cohorts c),
      'tiers',(select jsonb_agg(to_jsonb(t) order by user_id) from app_breakaway_social.league_tiers t),
      'activation',(select activated_at from app_breakaway_social.league_config),
      'dispatcher',(select pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure)));"""))

def fixture_id(i):
    return '20000000-0000-0000-0000-' + str(i).zfill(12)

def practice(i):
    return sql(f"""begin;set local role authenticated;
select set_config('request.jwt.claim.sub','{fixture_id(i)}',true);
select public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','parallel','date',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'day',to_char(now() at time zone 'UTC','YYYY-MM-DD'),'drill','sole','seconds',300))));commit;""")

def view(i):
    return sql(f"begin;set local role authenticated;select set_config('request.jwt.claim.sub','{fixture_id(i)}',true);select public.breakaway_social_call('getWeeklyLeague','{{}}');commit;")

def reject(deployment, message):
    before = snapshot()
    try:
        sql(deployment)
    except RuntimeError as error:
        assert message in str(error), str(error)
    else:
        raise AssertionError('Upgrade accepted unreviewed state')
    assert snapshot() == before, 'Rejected upgrade changed competitive data or dispatcher'

try:
    command(['docker', 'run', '--name', NAME, '-e', 'POSTGRES_PASSWORD=disposable_local_only', '-d', 'postgres:17-alpine'])
    for attempt in range(60):
        if subprocess.run(['docker', 'exec', NAME, 'pg_isready', '-h', '127.0.0.1'], capture_output=True, timeout=10).returncode == 0:
            break
        time.sleep(.2)
    sql("""create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;""")
    for path in ['supabase/schemas/social.sql', 'supabase/schemas/weekly_leagues.sql', 'supabase/tests/social_rls.sql', 'supabase/tests/weekly_leagues.sql', 'supabase/tests/league_policy.sql']:
        apply(path)
        print('PASS', path, flush=True)
    # Upgrade an existing, populated 18-capacity baseline with current public-progress dispatcher.
    sql('drop schema app_breakaway_social cascade;drop function public.breakaway_social_call(text,jsonb);')
    apply('supabase/schemas/social.sql')
    apply('supabase/tests/fixtures/weekly_leagues_before_fifteen_player_policy.sql')
    sql("""update app_breakaway_social.league_config set activated_at=now()-interval '1 day';
insert into auth.users(id,email_confirmed_at,is_anonymous) select ('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now(),false from generate_series(1,36) i;
insert into app_breakaway_social.profiles select id,'Concurrent','concurrent_'||right(id::text,12),'',true from auth.users;
insert into app_breakaway_social.league_cohorts(id,week_start,tier,ordinal,settled_at) values ('40000000-0000-0000-0000-000000000001',date_trunc('week',now() at time zone 'UTC')::date-7,2,1,now()),('40000000-0000-0000-0000-000000000002',date_trunc('week',now() at time zone 'UTC')::date,2,1,null);
insert into app_breakaway_social.league_members(id,cohort_id,user_id,week_start,xp) select ('50000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'40000000-0000-0000-0000-000000000001',case when i=18 then null else ('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid end,date_trunc('week',now() at time zone 'UTC')::date-7,100-i from generate_series(1,18) i;
insert into app_breakaway_social.league_results select id,row_number() over(order by xp desc),18,xp,2,'held',false from app_breakaway_social.league_members;
insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) select '40000000-0000-0000-0000-000000000002',('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,date_trunc('week',now() at time zone 'UTC')::date,20 from generate_series(1,16) i;""")
    deployment = (ROOT / 'supabase/deploy/league_policy.sql').read_text()
    reject(deployment, 'Open cohort exceeds 15')
    sql("delete from app_breakaway_social.league_members where cohort_id='40000000-0000-0000-0000-000000000002' and user_id='20000000-0000-0000-0000-000000000016';")
    sql('alter function app_breakaway_social.league_view(uuid) security definer;')
    reject(deployment, 'Unreviewed league_view')
    sql('alter function app_breakaway_social.league_view(uuid) security invoker;')
    sql('alter table app_breakaway_social.league_members disable row level security;')
    reject(deployment, 'Unreviewed league storage')
    sql('alter table app_breakaway_social.league_members enable row level security;')
    before = snapshot()
    preflight = json.loads(apply('supabase/deploy/preflight_league_policy.sql'))
    assert preflight['oversizedOpenCohorts'] == 0 and preflight['dispatcherReviewed']
    assert all(preflight[name+'Reviewed'] for name in ['league_settle','league_credit','league_view'])
    sql(deployment)
    assert snapshot() == before, 'Upgrade changed existing rows, XP, history, activation or dispatcher'
    sql(deployment)
    assert snapshot() == before, 'Retry changed state'
    postflight = json.loads(apply('supabase/deploy/verify_league_policy.sql'))
    assert all(postflight[name+'Installed'] for name in ['league_settle','league_credit','league_view'])
    assert postflight['dispatcherReviewed'] and postflight['privateLeagueTables'] == 5
    assert postflight['clientTablePrivileges'] == postflight['clientHelperPrivileges'] == 0
    assert postflight['authenticatedRpc'] and not postflight['anonymousRpc']
    result = json.loads(sql("select app_breakaway_social.league_view('20000000-0000-0000-0000-000000000001');"))
    assert result['capacity'] == 15 and result['promotionCount'] == 11 and result['demotionCount'] == 4
    assert result['history'][0]['participantCount'] == 18 and result['history'][0]['xp'] == 99
    print('PASS guarded upgrade/retry, oversized/RLS/helper-security rejection, exact rows/XP/tombstones/history/dispatcher preservation', flush=True)
    # Fresh synthetic competitors prove concurrency and caps on the upgraded functions.
    sql('truncate app_breakaway_social.league_results,app_breakaway_social.league_members,app_breakaway_social.league_cohorts,app_breakaway_social.league_tiers;')
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as pool:
        list(pool.map(practice, range(1, 37)))
    assert sql('select count(*) from app_breakaway_social.league_cohorts;').strip() == '3'
    assert sql("select string_agg(n::text,',' order by n) from(select count(*) n from app_breakaway_social.league_members group by cohort_id)t;").strip() == '6,15,15'
    assert sql('select sum(xp) from app_breakaway_social.league_members;').strip() == '720'
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        list(pool.map(practice, [1]*20))
    assert sql(f"select xp from app_breakaway_social.league_members where user_id='{fixture_id(1)}';").strip() == '20'
    sql("update app_breakaway_social.league_cohorts set week_start=week_start-7,tier=2;update app_breakaway_social.league_members set week_start=week_start-7;")
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as pool:
        list(pool.map(view, range(1, 37)))
    assert sql('select count(*) from app_breakaway_social.league_results;').strip() == '36'
    assert sql("select count(*) from app_breakaway_social.league_results where outcome='promoted';").strip() == '28'
    assert sql("select count(*) from app_breakaway_social.league_results where outcome='demoted';").strip() == '8'
    assert sql("select count(*) from app_breakaway_social.league_results where outcome='held';").strip() == '0'
    assert sql('select count(*) from app_breakaway_social.league_results where podium;').strip() == '9'
    print('PASS 36 concurrent real-dispatch enrollments (15/15/6), replay caps, concurrent rollover (28 up/8 down/0 held), immutable results', flush=True)
    # Existing minute-based XP and daily cap still bound fresh credit. Previously
    # settled fixture credit remains in daily XP, so only the remaining 180 enters.
    batch = f"""begin;set local role authenticated;select set_config('request.jwt.claim.sub','{fixture_id(1)}',true);
select public.breakaway_social_call('syncPractice',jsonb_build_object('events',(select jsonb_agg(jsonb_build_object('id','cap-'||i,'date',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'day',to_char(now() at time zone 'UTC','YYYY-MM-DD'),'drill','sole','seconds',300)) from generate_series(1,20) i)));commit;"""
    sql(batch)
    assert sql(f"select xp from app_breakaway_social.daily_xp where user_id='{fixture_id(1)}';").strip() == '200'
    assert sql(f"select xp from app_breakaway_social.league_members where user_id='{fixture_id(1)}' and week_start=date_trunc('week',now() at time zone 'UTC')::date;").strip() == '180'
    after_cap = snapshot()
    sql(batch)
    assert snapshot() == after_cap, 'Capped replay changed XP, results, membership or dispatcher'
    # Owner-only synthetic helper invocation exercises the independent weekly cap.
    sql(f"select app_breakaway_social.league_credit('{fixture_id(1)}',now(),2000);")
    assert sql(f"select xp from app_breakaway_social.league_members where user_id='{fixture_id(1)}' and week_start=date_trunc('week',now() at time zone 'UTC')::date;").strip() == '1400'
    print('PASS minute-based accepted XP, 200/day cap, capped replay, independent 1400/week ceiling', flush=True)
finally:
    try:
        subprocess.run(['docker', 'rm', '-f', NAME], capture_output=True, timeout=15)
    except subprocess.TimeoutExpired:
        print('Cleanup timed out; remove own disposable container only:', NAME, flush=True)
