/** Embedded disposable PostgreSQL; synthetic fixtures only, no service or hosted data. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Install a pinned @electric-sql/pglite outside this checkout and pass its module path.
const modulePath = process.env.LEAGUE_PGLITE_MODULE;
const { PGlite } = await import(modulePath ? pathToFileURL(resolve(modulePath)).href : "@electric-sql/pglite");
const db = new PGlite();
const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const sql = (text) => db.exec(text);
const scalar = async (text) => (await db.query(text)).rows[0].value;
const uid = (index) => `80000000-0000-0000-0000-${String(index).padStart(12, "0")}`;
const asPlayer = async (index, action = "getWeeklyLeague", body = {}) => {
  await sql(`set role authenticated; select set_config('request.jwt.claim.sub','${uid(index)}',false);`);
  try {
    return (await db.query("select public.breakaway_social_call($1,$2::jsonb) as value", [action, JSON.stringify(body)])).rows[0].value;
  } finally {
    await sql("reset role;");
  }
};
const snapshot = () => scalar(`select jsonb_build_object(
 'members',(select jsonb_agg(to_jsonb(m) order by id) from app_breakaway_social.league_members m),
 'practice',(select jsonb_agg(to_jsonb(p) order by user_id,event_id) from app_breakaway_social.practice_events p),
 'results',(select jsonb_agg(to_jsonb(r) order by member_id) from app_breakaway_social.league_results r),
 'activation',(select activated_at from app_breakaway_social.league_config)) as value`);

try {
  await sql(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  await sql(await read("supabase/schemas/social.sql"));
  await sql(await read("supabase/schemas/weekly_leagues.sql"));
  for (const path of ["supabase/tests/social_rls.sql", "supabase/tests/weekly_leagues.sql", "supabase/tests/league_policy.sql"]) {
    await sql(await read(path));
    console.log("PASS", path);
  }
  await sql(await read("supabase/schemas/league_opponents.sql"));
  await sql(await read("supabase/tests/fixtures/league_view_before_open_access.sql"));
  await sql(`insert into auth.users select ('80000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now(),false from generate_series(1,18)i;
insert into app_breakaway_social.profiles(user_id,name,handle,listed) select id,'Synthetic player','fixture_'||right(id::text,12),true from auth.users where id<>'${uid(18)}';
update app_breakaway_social.profiles set listed=false where user_id='${uid(17)}';`);
  const before = await snapshot();
  const deployment = await read("supabase/deploy/league_open_access.sql");
  await sql("alter function app_breakaway_social.league_view(uuid) security definer;");
  await assert.rejects(sql(deployment), /Unreviewed leagueViewReviewed/);
  await sql("rollback;alter function app_breakaway_social.league_view(uuid) security invoker;");
  assert.deepEqual(await snapshot(), before);
  await sql(deployment);
  await sql(deployment);
  assert.deepEqual(await snapshot(), before, "activation/retry must preserve all existing data");
  const checks = (await sql(await read("supabase/deploy/verify_league_open_access.sql"))).find((r) => r.rows.length)?.rows[0].jsonb_build_object;
  assert.ok(checks);
  assert.ok(Object.entries(checks).every(([key, value]) => key === "anonymousRpc" ? value === false : key === "oversizedOpenCohorts" ? value === 0 : value === true));
  assert.equal((await asPlayer(17)).status, "unranked", "private profile must not enroll");
  assert.equal((await asPlayer(18)).status, "unranked", "missing profile must not enroll");
  assert.equal(await scalar("select count(*)::int as value from app_breakaway_social.league_members"), 0);
  const first = await asPlayer(1);
  assert.equal(first.status, "active");
  assert.equal(first.personalXp, 0);
  assert.equal(first.participantCount, 15);
  assert.equal(first.items.length, 15);
  assert.equal(first.history.length, 0);
  assert.equal(first.items.filter((row) => row.player.kind === "computer").length, 14);
  assert.equal(first.items.find((row) => row.player.id === uid(1)).xp, 0);
  assert.equal(await scalar("select count(*)::int as value from app_breakaway_social.practice_events"), 0);
  const repeated = await asPlayer(1);
  assert.equal(repeated.cohortId, first.cohortId);
  assert.equal(repeated.personalXp, 0);
  assert.deepEqual(repeated.items.map((row) => row.player.id), first.items.map((row) => row.player.id));
  for (let index = 2; index <= 16; index++) assert.equal((await asPlayer(index)).personalXp, 0);
  assert.equal(await scalar("select max(n)::int as value from(select count(*) n from app_breakaway_social.league_members group by cohort_id)t"), 15);
  assert.equal((await asPlayer(16)).participantCount, 15);
  console.log("PASS zero-history 0-XP enrollment, 15 slots, idempotent/rest-day reads, public opt-in and capacity");
  await sql(`insert into app_breakaway_social.blocks values('${uid(1)}','${uid(2)}');`);
  const blocked = await asPlayer(1);
  assert.equal(blocked.participantCount, 15);
  assert.equal(blocked.items.length, 14);
  assert.ok(!blocked.items.some((row) => row.player.id === uid(2)));
  await sql(`update auth.users set email_confirmed_at=null where id='${uid(18)}';`);
  await assert.rejects(asPlayer(18), /confirmed email account/);
  await sql(`set role authenticated;`);
  await assert.rejects(sql("select * from app_breakaway_social.league_members"), /permission denied/);
  await assert.rejects(sql(`select app_breakaway_social.league_view('${uid(1)}')`), /permission denied/);
  await sql("reset role;");
  console.log("PASS confirmed-account RPC, private helper/table access, blocked-player visibility");
  // Move synthetic competitions to the prior week to exercise real lazy settlement.
  await sql("update app_breakaway_social.league_cohorts set week_start=week_start-7;update app_breakaway_social.league_members set week_start=week_start-7;");
  const next = await asPlayer(1);
  assert.equal(next.status, "active");
  assert.notEqual(next.cohortId, first.cohortId);
  assert.equal(next.personalXp, 0);
  assert.equal(next.participantCount, 15);
  assert.equal(next.history.length, 1);
  assert.equal(next.history[0].xp, 0);
  assert.notEqual(next.history[0].outcome, "promoted");
  assert.equal(await scalar("select count(*)::int as value from app_breakaway_social.practice_events"), 0);
  const results = await scalar("select count(*)::int as value from app_breakaway_social.league_results");
  assert.equal((await asPlayer(1)).cohortId, next.cohortId);
  assert.equal(await scalar("select count(*)::int as value from app_breakaway_social.league_results"), results);
  // Only real accepted practice earns XP; a read never retroactively awards credit.
  await sql("update app_breakaway_social.league_config set activated_at=now()-interval '1 day';");
  const date = await scalar(`select to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') as value`);
  const practice = {events: [{id: "actual-completed-drill", date, day: date.slice(0,10), drill: "sole", seconds: 300}]};
  await asPlayer(1, "syncPractice", practice);
  const earned = await asPlayer(1);
  assert.equal(earned.personalXp, 20);
  assert.equal(earned.cohortId, next.cohortId);
  await asPlayer(1, "syncPractice", practice);
  assert.equal((await asPlayer(1)).personalXp, 20);
  console.log("PASS zero-training next-week re-entry, exact-once settlement, no unearned promotion, real XP and replay dedup");
} finally {
  await db.close();
}
