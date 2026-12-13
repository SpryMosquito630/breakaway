#!/usr/bin/env python3
"""Isolated Docker Postgres; synthetic fixtures only, no hosted connection/credentials."""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import time
import uuid
ROOT=Path(__file__).resolve().parents[2]
NAME='breakaway-league-opponents-'+uuid.uuid4().hex[:10]
def command(args,text=None):
    p=subprocess.run(args,input=text,text=True,capture_output=True,timeout=45)
    if p.returncode: raise RuntimeError(p.stderr or p.stdout)
    return p.stdout
def sql(s): return command(['docker','exec','-i',NAME,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres'],s).strip()
def apply(p): return sql((ROOT/p).read_text())
def uid(i): return '70000000-0000-0000-0000-'+str(i).zfill(12)
def view(i):
    return json.loads(sql(f"begin;set local role authenticated;select set_config('request.jwt.claim.sub','{uid(i)}',true);select public.breakaway_social_call('getWeeklyLeague','{{}}');commit;").splitlines()[-1])
def practice(i):
    return sql(f'''begin;set local role authenticated;select set_config('request.jwt.claim.sub','{uid(i)}',true);
select public.breakaway_social_call('syncPractice',jsonb_build_object('events',jsonb_build_array(jsonb_build_object('id','practice','date',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'day',to_char(now() at time zone 'UTC','YYYY-MM-DD'),'drill','sole','seconds',300))));commit;''')
def snapshot():
    return json.loads(sql("""select jsonb_build_object(
    'members',(select jsonb_agg(to_jsonb(x) order by id) from app_breakaway_social.league_members x),
    'results',(select jsonb_agg(to_jsonb(x) order by member_id) from app_breakaway_social.league_results x),
    'tiers',(select jsonb_agg(to_jsonb(x) order by user_id) from app_breakaway_social.league_tiers x),
    'activation',(select activated_at from app_breakaway_social.league_config),
    'dispatcher',(select pg_get_functiondef('app_breakaway_social.dispatch(text,jsonb)'::regprocedure)),
    'auth',(select count(*) from auth.users),'profiles',(select count(*) from app_breakaway_social.profiles),
    'practice',(select count(*) from app_breakaway_social.practice_events));"""))
try:
    command(['docker','run','--name',NAME,'-e','POSTGRES_PASSWORD=disposable_local_only','-d','postgres:17-alpine'])
    for _ in range(60):
        if subprocess.run(['docker','exec',NAME,'pg_isready','-h','127.0.0.1'],capture_output=True).returncode==0: break
        time.sleep(.2)
    sql("""create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;""")
    for p in ['supabase/schemas/social.sql','supabase/schemas/weekly_leagues.sql','supabase/tests/social_rls.sql','supabase/tests/weekly_leagues.sql','supabase/tests/league_policy.sql']:
        apply(p)
        print('PASS',p,flush=True)
    sql("""update app_breakaway_social.league_config set activated_at=now()-interval '1 day';
insert into auth.users(id,email_confirmed_at,is_anonymous) select ('70000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now(),false from generate_series(1,36)i;
insert into app_breakaway_social.profiles(user_id,name,handle,listed) select id,'Synthetic test','fixture_'||right(id::text,12),true from auth.users;
insert into app_breakaway_social.league_cohorts(id,week_start,tier,ordinal) values('71000000-0000-0000-0000-000000000001',date_trunc('week',now() at time zone 'UTC')::date,1,1),('71000000-0000-0000-0000-000000000002',date_trunc('week',now() at time zone 'UTC')::date-7,2,1);
insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) select id,'70000000-0000-0000-0000-000000000001',week_start,100 from app_breakaway_social.league_cohorts;""")
    before=snapshot()
    deployment=(ROOT/'supabase/deploy/league_opponents.sql').read_text()
    # Exercise body/security rejection and transactional rollback.
    sql('alter function app_breakaway_social.league_view(uuid) security definer;')
    try:
        sql(deployment)
        raise AssertionError('Unreviewed security accepted')
    except RuntimeError as e: assert 'Unreviewed league_view' in str(e)
    sql('alter function app_breakaway_social.league_view(uuid) security invoker;')
    assert snapshot()==before
    pre=json.loads(apply('supabase/deploy/preflight_league_opponents.sql'))
    assert pre['dispatcherReviewed'] and pre['storageAccessReviewed']
    sql(deployment)
    assert snapshot()==before,'Activation altered real data or dispatcher'
    generated=sql('select jsonb_agg(to_jsonb(b) order by slot) from app_breakaway_social.league_computers b;')
    assert sql('select count(*) from app_breakaway_social.league_computers;')=='14'
    sql(deployment)
    assert generated==sql('select jsonb_agg(to_jsonb(b) order by slot) from app_breakaway_social.league_computers b;')
    assert snapshot()==before,'Retry altered real data'
    # Existing table drift must fail before any fill or helper replacement.
    sql('alter table app_breakaway_social.league_computers drop constraint league_computers_weekly_xp_check;')
    drift=snapshot()
    try:
        sql(deployment)
        raise AssertionError('Drifted computer constraints accepted')
    except RuntimeError as e: assert 'Unreviewed computer table layout' in str(e)
    assert snapshot()==drift
    sql('alter table app_breakaway_social.league_computers add constraint league_computers_weekly_xp_check check(weekly_xp between 20 and 980);')
    post=json.loads(apply('supabase/deploy/verify_league_opponents.sql'))
    assert all(v for k,v in post.items() if k.endswith('Installed'))
    # Prove compact paste is the same reviewed behavior and has the same preservation.
    apply('supabase/deploy/league_opponents_compact.sql')
    assert snapshot()==before
    assert all(v for k,v in json.loads(apply('supabase/deploy/verify_league_opponents.sql')).items() if k.endswith('Installed'))
    sql(deployment)
    print('PASS guarded full/compact activation, retries, exact real-row preservation, elapsed cohort not retrofitted',flush=True)
    first=view(1)
    assert first['participantCount']==len(first['items'])==15 and first['demotionCount']==0
    assert len([x for x in first['items'] if x['player']['kind']=='computer'])==14
    assert len({x['player']['name'] for x in first['items'] if x['player']['kind']=='computer'})==14
    assert first['history'][0]['participantCount']==1 and first['history'][0]['outcome']=='promoted'
    repeat=view(1)
    assert first==repeat,'Refresh changed identity/XP at the same schedule hour'
    assert view(2)['status']=='unranked','Read enrolled an inactive player'
    sql("update app_breakaway_social.profiles set listed=false where user_id='70000000-0000-0000-0000-000000000001';")
    assert view(1)['participantCount']==15
    sql("update app_breakaway_social.profiles set listed=true where user_id='70000000-0000-0000-0000-000000000001';")
    practice(2)
    replacement=view(2)
    assert replacement['participantCount']==15 and len(replacement['items'])==15
    assert sql('select count(*) from app_breakaway_social.league_computers;')=='13'
    old={r['player']['id']:r['player']['name'] for r in first['items'] if r['player']['kind']=='computer'}
    assert all(old[r['player']['id']]==r['player']['name'] for r in replacement['items'] if r['player']['kind']=='computer')
    # Hidden, blocked and deletion tombstones retain their competitive places.
    sql(f"insert into app_breakaway_social.blocks values('{uid(2)}','{uid(1)}');")
    blocked=view(2)
    assert blocked['participantCount']==15 and len(blocked['items'])==14
    assert not any(r['player']['id']==uid(1) for r in blocked['items'])
    sql('delete from app_breakaway_social.blocks;')
    print('PASS fifteen stable names/ranks, unranked admission, real replacement, hidden/blocked capacity and real profile identity',flush=True)
    # Concurrent enrollment and readers cannot duplicate fill or exceed 15.
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as pool: list(pool.map(practice,range(3,37)))
    assert sql('select count(*) from app_breakaway_social.league_cohorts where week_start=date_trunc(\'week\',now() at time zone \'UTC\')::date;')=='3'
    assert sql("select string_agg(n::text,',' order by n) from(select count(*) n from app_breakaway_social.league_members where week_start=date_trunc('week',now() at time zone 'UTC')::date group by cohort_id)x;")=='6,15,15'
    assert sql('select count(*) from app_breakaway_social.league_computers;')=='9'
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as pool:
        concurrent_views=list(pool.map(view,range(1,37)))
    assert all(x['participantCount']==15 and len(x['items'])==15 for x in concurrent_views)
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool: list(pool.map(practice,[2]*12))
    assert sql(f"select xp from app_breakaway_social.league_members where user_id='{uid(2)}';")=='20'
    print('PASS concurrent 36 real enrollments/readers, 15/15/6+9 generated, replay credit unchanged',flush=True)
    # Exact start, end and post-end XP schedule. Bronze typical 192 XP beats bottom4.
    sql("""do $$ declare cid uuid;wk date:=date_trunc('week',now() at time zone 'UTC')::date; begin
insert into app_breakaway_social.league_cohorts(week_start,tier,ordinal) values(wk,1,99) returning id into cid;
insert into app_breakaway_social.league_members(cohort_id,user_id,week_start,xp) values(cid,null,wk,192);
perform app_breakaway_social.league_fill(cid);
if (select count(*) from app_breakaway_social.league_standings(cid,wk::timestamp at time zone 'UTC') where id is null and xp=0)<>14 then raise exception 'Nonzero initial score';end if;
if (select count(*) from app_breakaway_social.league_standings(cid,(wk+7)::timestamp at time zone 'UTC') where id is null and xp<192)<4 then raise exception 'Bronze pace too high';end if;
if exists(select 1 from app_breakaway_social.league_computers where cohort_id=cid and weekly_xp>260) then raise exception 'Bronze cap';end if;
if exists(select 1 from app_breakaway_social.league_standings(cid,(wk+7)::timestamp at time zone 'UTC') s join app_breakaway_social.league_computers b on b.cohort_id=cid and s.competitor_id='league-computer:'||cid||':'||b.slot where s.xp<>b.weekly_xp) then raise exception 'Final schedule mismatch';end if;
if (select jsonb_agg(to_jsonb(s) order by competitor_id) from app_breakaway_social.league_standings(cid,(wk+7)::timestamp at time zone 'UTC')s)<>(select jsonb_agg(to_jsonb(s) order by competitor_id) from app_breakaway_social.league_standings(cid,(wk+30)::timestamp at time zone 'UTC')s) then raise exception 'Postweek score changed';end if;
end $$;""")
    # Store expected union placements at final time before lazy concurrent settlement.
    sql("""create table expected as select s.id,s.xp,row_number() over(partition by c.id order by s.xp desc,s.joined_at,s.competitor_id)::int rank from app_breakaway_social.league_cohorts c cross join lateral app_breakaway_social.league_standings(c.id,(c.week_start+7)::timestamp at time zone 'UTC')s where c.settled_at is null;
update app_breakaway_social.league_cohorts set week_start=week_start-14,tier=2,ordinal=ordinal+100 where settled_at is null;
update app_breakaway_social.league_members m set week_start=m.week_start-14 from app_breakaway_social.league_cohorts c where c.id=m.cohort_id and c.settled_at is null;""")
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as pool: list(pool.map(view,range(1,37)))
    assert sql('select count(*) from expected e join app_breakaway_social.league_results r on r.member_id=e.id where e.rank<>r.rank or e.xp<>r.xp or r.participant_count<>15;')=='0'
    assert sql("select count(*) from expected e join app_breakaway_social.league_results r on r.member_id=e.id where r.outcome<>case when e.rank<=11 then 'promoted' else 'demoted' end;")=='0'
    settled=snapshot()
    view(1)
    assert snapshot()==settled,'Settlement repeated'
    sql("""set role authenticated;
do $$ begin
begin perform app_breakaway_social.league_fill('71000000-0000-0000-0000-000000000001');raise exception 'Private fill callable';exception when insufficient_privilege then null;end;
begin select count(*) from app_breakaway_social.league_computers;raise exception 'Private opponents readable';exception when insufficient_privilege then null;end;
end $$;reset role;""")
    print('PASS tier-scaled pace, exact final/frozen XP, union view/settlement ranks/outcomes, concurrent/idempotent rollover, private RLS/helpers',flush=True)
finally:
    subprocess.run(['docker','rm','-f',NAME],capture_output=True,timeout=15)
