import test from "node:test";
import assert from "node:assert/strict";
import { leagueScreenState } from "../src/social/leagueScreenState";
import type { SharedLeague } from "../src/social/networkTypes";

const unranked: SharedLeague = {
  status: "unranked",
  tier: 1,
  start: "2026-12-07T00:00:00Z",
  end: "2026-12-14T00:00:00Z",
  cohortId: null,
  participantCount: 0,
  capacity: 15,
  promotionCount: 0,
  demotionCount: 0,
  promotionRankEnd: null,
  demotionRankStart: null,
  items: [],
  nextCursor: null,
  personalRank: null,
  personalXp: 0,
  history: [],
  podiumCount: 0,
};
const ready = {
  connection: {
    eligible: true,
    configured: true,
    loading: false,
    error: "",
    user: { id: "player", email: "player@example.invalid", verified: true },
  },
  own: { listed: true },
  league: unranked as SharedLeague | null,
  loading: false,
  error: false,
  syncError: false,
};

test("only an authoritative unranked empty week invites training to join", () => {
  assert.equal(leagueScreenState(ready), "inactive");
  // Last week's finishes and trophies do not make this week active.
  assert.equal(
    leagueScreenState({ ...ready, league: { ...unranked, podiumCount: 3 } }),
    "inactive",
  );
  for (const league of [
    null,
    { ...unranked, personalXp: 20 },
    { ...unranked, cohortId: "cohort" },
    { ...unranked, personalRank: 1 },
    { ...unranked, participantCount: 1 },
    { ...unranked, items: [{}] } as SharedLeague,
  ])
    assert.equal(leagueScreenState({ ...ready, league }), "error");
});

test("pending requests and errors cannot masquerade as an empty shared week", () => {
  assert.equal(leagueScreenState({ ...ready, loading: true }), "loading");
  assert.equal(leagueScreenState({ ...ready, error: true }), "error");
  assert.equal(leagueScreenState({ ...ready, syncError: true }), "error");
  assert.equal(
    leagueScreenState({ ...ready, connection: { ...ready.connection, loading: true } }),
    "loading",
  );
  assert.equal(
    leagueScreenState({
      ...ready,
      connection: { ...ready.connection, error: "Connection failed" },
    }),
    "accountError",
  );
});

test("account, visibility and eligibility retain distinct actions", () => {
  assert.equal(leagueScreenState({ ...ready, own: null }), "account");
  assert.equal(leagueScreenState({ ...ready, own: { listed: false } }), "account");
  assert.equal(
    leagueScreenState({ ...ready, connection: { ...ready.connection, user: null } }),
    "account",
  );
  assert.equal(
    leagueScreenState({
      ...ready,
      connection: {
        ...ready.connection,
        user: { ...ready.connection.user, verified: false },
      },
    }),
    "account",
  );
  assert.equal(
    leagueScreenState({
      ...ready,
      connection: { ...ready.connection, configured: false },
    }),
    "unavailable",
  );
  assert.equal(
    leagueScreenState({ ...ready, connection: { ...ready.connection, eligible: false } }),
    "profileUnavailable",
  );
});

test("a real admitted cohort keeps its authoritative standings", () => {
  assert.equal(
    leagueScreenState({
      ...ready,
      league: {
        ...unranked,
        status: "active",
        cohortId: "real-cohort",
        personalRank: 8,
        personalXp: 110,
        participantCount: 15,
      },
    }),
    "active",
  );
});

test("profile access cannot ask a player to repeat completed or saved practice", () => {
  const restricted = {
    ...ready,
    connection: { ...ready.connection, eligible: false },
  };
  for (const evidence of [
    {},
    { hasWeeklyPractice: true },
    { hasUnsubmittedPractice: true },
    { hasWeeklyPractice: true, syncing: true },
  ])
    assert.equal(leagueScreenState({ ...restricted, ...evidence }), "profileUnavailable");
  assert.equal(leagueScreenState({ ...ready, hasWeeklyPractice: true }), "error");
  assert.equal(leagueScreenState({ ...ready, hasUnsubmittedPractice: true }), "resume");
});

test("refresh keeps a known same-owner active cohort mounted, while unranked waits", () => {
  const active = {
    ...unranked,
    status: "active" as const,
    cohortId: "cohort",
    personalRank: 8,
    participantCount: 15,
    personalXp: 110,
  };
  assert.equal(leagueScreenState({ ...ready, loading: true, league: active }), "active");
  assert.equal(leagueScreenState({ ...ready, loading: true }), "loading");
  assert.equal(
    leagueScreenState({ ...ready, loading: true, league: active, own: null }),
    "loading",
  );
  assert.equal(
    leagueScreenState({
      ...ready,
      loading: true,
      league: active,
      connection: { ...ready.connection, user: null },
    }),
    "account",
  );
  assert.equal(
    leagueScreenState({ ...ready, loading: true, league: active, syncError: true }),
    "loading",
  );
});
