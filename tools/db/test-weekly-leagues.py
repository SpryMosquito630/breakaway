#!/usr/bin/env python3
"""Disposable Postgres only. No production endpoint, credential, user, or data is used."""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import time
import uuid

ROOT = Path(__file__).resolve().parents[2]
NAME = 'breakaway-league-' + uuid.uuid4().hex[:10]

def command(args, text=None):
    result = subprocess.run(args, input=text, text=True, capture_output=True, timeout=45)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout

def sql(text, database='postgres'):
    return command(['docker', 'exec', '-i', NAME, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', database], text)

def fixture_id(i):
    return '20000000-0000-0000-0000-' + str(i).zfill(12)

def practice(i):
    uid = fixture_id(i)
    return sql(f"""begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','{uid}',true);
select public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','parallel','date',to_char(now() at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"'),'day',to_char(now() at time zone 'UTC','YYYY-MM-DD'),'drill','sole','seconds',300))));
commit;""")

def view(i):
    uid = fixture_id(i)
    return sql(f"begin;set local role authenticated;select set_config('request.jwt.claim.sub','{uid}',true);select public.breakaway_social_call('getWeeklyLeague','{{}}');commit;")

def retirement_snapshot():
    # Capture full row contents, including tombstones, without ever using hosted storage.
    return json.loads(sql("""select jsonb_build_object(
      'members',(select jsonb_agg(to_jsonb(m) order by id) from app_breakaway_social.league_members m),
      'results',(select jsonb_agg(to_jsonb(r) order by member_id) from app_breakaway_social.league_results r),
      'cohorts',(select jsonb_agg(to_jsonb(c) order by id) from app_breakaway_social.league_cohorts c),
      'activation',(select activated_at from app_breakaway_social.league_config));"""))

def check_retirement():
    sql('drop schema app_breakaway_social cascade;drop function public.breakaway_social_call(text,jsonb);')
    sql((ROOT / 'supabase/schemas/social.sql').read_text())
    sql((ROOT / 'supabase/tests/fixtures/weekly_leagues_before_platinum_retirement.sql').read_text())
    sql((ROOT / 'supabase/tests/platinum_retirement_fixture.sql').read_text())
    before = retirement_snapshot()
    deployment = (ROOT / 'supabase/deploy/retire_platinum.sql').read_text()
    sql('alter function app_breakaway_social.league_view(uuid) security definer;')
    try:
        sql(deployment)
        raise AssertionError('Unreviewed security configuration accepted')
    except RuntimeError as error:
        assert 'Unreviewed league_view' in str(error), str(error)
    assert before == retirement_snapshot(), 'Rejected migration mutated data'
    sql('alter function app_breakaway_social.league_view(uuid) security invoker;')
    sql('update app_breakaway_social.league_cohorts set ordinal=2147483647 where tier=5 and settled_at is not null;')
    overflow = retirement_snapshot()
    try:
        sql(deployment)
        raise AssertionError('Ordinal overflow accepted')
    except RuntimeError as error:
        assert 'Sapphire ordinal overflow' in str(error), str(error)
    assert overflow == retirement_snapshot(), 'Overflow failure was not atomic'
    sql('update app_breakaway_social.league_cohorts set ordinal=2 where tier=5 and settled_at is not null;')
    preflight = json.loads(sql((ROOT / 'supabase/deploy/preflight_platinum_retirement.sql').read_text()))
    assert all(preflight[name] for name in ['dispatcherReviewed', 'league_settleReviewed', 'league_creditReviewed', 'league_viewReviewed'])
    assert preflight['openRetiredCohorts'] == 3 and preflight['retiredUserTiers'] == 17
    sql(deployment)
    after = retirement_snapshot()
    assert before['members'] == after['members'], 'Member identity, XP, rank tie or tombstone changed'
    assert before['results'] == after['results'], 'Existing settled results changed'
    assert before['activation'] == after['activation'], 'Activation reset'
    for old, new in zip(before['cohorts'], after['cohorts']):
        if old['tier'] == 4 and old['settled_at'] is None:
            assert new['tier'] == 5
            assert {k:v for k,v in old.items() if k not in ['tier','ordinal']} == {k:v for k,v in new.items() if k not in ['tier','ordinal']}
        else:
            assert old == new, 'Unrelated or settled cohort changed'
    assert sql('select count(*) from app_breakaway_social.league_tiers where tier=4;').strip() == '0'
    assert sql('select string_agg(ordinal::text,\',\' order by ordinal) from app_breakaway_social.league_cohorts where tier=5 and week_start=date_trunc(\'week\',now() at time zone \'UTC\')::date;').strip() == '1,2,3,4'
    sql(deployment)
    assert after == retirement_snapshot(), 'Retry mutated cohorts, XP or results'
    postflight = json.loads(sql((ROOT / 'supabase/deploy/verify_platinum_retirement.sql').read_text()))
    assert all(postflight[name] for name in ['dispatcherReviewed','league_settleInstalled','league_creditInstalled','league_viewInstalled','authenticatedRpc'])
    assert postflight['privateLeagueTables'] == 5 and postflight['clientTablePrivileges'] == 0 and postflight['clientHelperPrivileges'] == 0 and postflight['anonymousRpc'] is False
    assert postflight['retiredUserTiers'] == 0 and postflight['openRetiredCohorts'] == 0
    # The old historical tier remains in storage and is projected as Sapphire for all clients.
    result = json.loads(sql("select app_breakaway_social.league_view('30000000-0000-0000-0000-000000000001');"))
    assert result['tier'] == 5 and result['personalXp'] == 99 and result['personalRank'] == 1
    assert result['history'][0]['tier'] == 5 and result['history'][0]['nextTier'] == 5 and result['podiumCount'] == 1
    assert result['participantCount'] == 18 and len(result['items']) == 17, 'Deleted competitive slot or visibility changed'
    # The elapsed legacy cohort settles using Sapphire movement, including Gold demotion.
    assert sql("select count(*) from app_breakaway_social.league_results r join app_breakaway_social.league_members m on m.id=r.member_id where m.week_start=date_trunc('week',now() at time zone 'UTC')::date-7 and ((outcome='promoted' and next_tier=6) or (outcome='demoted' and next_tier=3));").strip() == '10'
    assert sql("select count(*) from app_breakaway_social.league_results where next_tier=4;").strip() == '1', 'New result entered retired tier'
    sql((ROOT / 'supabase/deploy/verify_weekly_leagues.sql').read_text())
    # Real accepted practice resumes the same migrated competition and preserves replay caps.
    event = """begin;set local role authenticated;select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','after-retirement','date',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'day',to_char(now() at time zone 'UTC','YYYY-MM-DD'),'drill','sole','seconds',300))));commit;"""
    sql(event)
    sql(event)
    assert sql("select xp from app_breakaway_social.league_members where user_id='30000000-0000-0000-0000-000000000001' and week_start=date_trunc('week',now() at time zone 'UTC')::date;").strip() == '119'
    sql('delete from auth.users;')
    print('PASS retirement drift rejection, old/new guards, ordinal collisions, exact XP/member/result/history/tombstone preservation, retry, legacy settlement, resumed practice and replay', flush=True)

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
    for path in ['supabase/schemas/social.sql', 'supabase/schemas/weekly_leagues.sql', 'supabase/tests/social_rls.sql', 'supabase/tests/weekly_leagues.sql']:
        sql((ROOT / path).read_text())
        print('PASS', path, flush=True)
    check_retirement()
    # Also prove the reviewed, repeatable deployment can upgrade existing social storage.
    sql('drop schema app_breakaway_social cascade;drop function public.breakaway_social_call(text,jsonb);')
    source = (ROOT / 'supabase/schemas/social.sql').read_text()
    source = source.replace(" elsif action='getWeeklyLeague' then\n  if body <> '{}'::jsonb then raise exception 'Unexpected league fields.';end if;\n  return app_breakaway_social.league_view(uid);\n", '')
    source = source.replace("   select coalesce((select xp from app_breakaway_social.daily_xp where user_id=uid and utc_day=(dt at time zone 'UTC')::date),0) into old_xp;\n", '')
    source = source.replace(" returning xp into new_xp;\n   perform app_breakaway_social.league_credit(uid,dt,new_xp-old_xp);", ';')
    sql(source)
    deployment = (ROOT / 'supabase/deploy/weekly_leagues.sql').read_text()
    sql(deployment)
    activation = sql('select activated_at from app_breakaway_social.league_config;')
    sql(deployment)
    assert activation == sql('select activated_at from app_breakaway_social.league_config;'), 'Activation reset on deployment retry'
    print('PASS additive deployment twice; activation unchanged')
    sql("""update app_breakaway_social.league_config set activated_at=now()-interval '1 day';
insert into auth.users(id,email_confirmed_at,is_anonymous) select ('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now(),false from generate_series(1,36) i;
insert into app_breakaway_social.profiles select id,'Concurrent','concurrent_'||right(id::text,12),'',true from auth.users;""")
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as pool:
        list(pool.map(practice, range(1, 37)))
    assert sql('select count(*) from app_breakaway_social.league_cohorts;').strip() == '2'
    assert sql('select min(n)||\',\'||max(n) from(select count(*) n from app_breakaway_social.league_members group by cohort_id)t;').strip() == '18,18'
    assert sql('select sum(xp) from app_breakaway_social.league_members;').strip() == '720'
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        list(pool.map(practice, [1]*20))
    assert sql('select xp from app_breakaway_social.league_members where user_id=\'' + fixture_id(1) + '\';').strip() == '20'
    print('PASS 36 concurrent enrollments; capacity 18, two stable cohorts, concurrent replay idempotent')
    sql("update app_breakaway_social.league_cohorts set week_start=week_start-7,tier=2;update app_breakaway_social.league_members set week_start=week_start-7;")
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as pool:
        list(pool.map(view, range(1, 37)))
    assert sql('select count(*) from app_breakaway_social.league_results;').strip() == '36'
    assert sql("select count(*) from app_breakaway_social.league_results where outcome='promoted';").strip() == '12'
    assert sql("select count(*) from app_breakaway_social.league_results where outcome='demoted';").strip() == '8'
    assert sql('select count(*) from app_breakaway_social.league_cohorts where settled_at is null;').strip() == '0'
    assert sql('select count(*) from app_breakaway_social.league_results where podium;').strip() == '6'
    print('PASS concurrent lazy rollover; immutable 36 results, 12 promotions, 8 demotions, 6 podiums')
finally:
    try:
        subprocess.run(['docker', 'rm', '-f', NAME], capture_output=True, timeout=15)
    except subprocess.TimeoutExpired:
        print('Cleanup timed out; remove only own disposable container:', NAME, flush=True)
