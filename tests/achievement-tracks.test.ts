import test from "node:test";
import assert from "node:assert/strict";
import {
  initialData,
  makeSession,
  type AppData,
  type History,
} from "../src/domain/model";
import { drills } from "../src/data/drills";
import {
  captureAchievementContext,
  sessionAchievementContext,
} from "../src/domain/achievementContext";
import { readTrainingBackup, trainingBackup } from "../src/domain/trainingBackup";
import { restoreAppData } from "../src/domain/storage";
import { deriveAchievements } from "../src/social/achievements";
import {
  initialAwardLedger,
  mergeSharedAchievements,
  recordAwards,
} from "../src/social/awardLedger";
import {
  allAchievementTracks,
  activePositionTrackIds,
} from "../src/social/achievementTracks";
import {
  initialAchievementTrackLedger,
  recordAchievementTraining,
  projectAchievementTracks,
  recordAchievementActionInLedger,
  restoreAchievementTrackLedger,
  mergeAchievementTrackLedgers,
  fullyCompletedSession,
  achievementTrackLedgerKey,
  type AchievementTrackLedger,
} from "../src/social/achievementTrackLedger";
import { createLocalStoreCore } from "../src/features/localStoreCore";
import {
  createTrainingLifetimeRecorder,
  achievementRelevantTransition,
} from "../src/social/lifetimeCore";
import { initialStreakLedger, restoreStreakLedger } from "../src/social/trainingStreak";
import { restoreAwardLedger } from "../src/social/awardLedger";
import { createAppStoreCore, APP_STORAGE_KEY } from "../src/state/appStoreCore";

const now = new Date("2026-12-03T20:00:00Z");
const at = (day: number, month = 10) => new Date(2026, month, day, 12).toISOString();
function player(): AppData {
  const data = initialData();
  data.onboarded = true;
  data.profile.ageBand = "adult";
  data.profile.position = "Midfielder";
  data.profile.days = ["Mon"];
  return data;
}
function session(
  id: string,
  date = at(2),
  drill = "wall",
  seconds = 300,
  difficulty = 1,
): History {
  return {
    id,
    date,
    seconds,
    done: 1,
    total: 1,
    skipped: 0,
    completed: true,
    drills: [{ id: drill, version: 4, difficulty, seconds, status: "done" }],
  };
}
const find = (ledger: AchievementTrackLedger, data: AppData, id: string) =>
  [
    ...projectAchievementTracks(ledger, data, [], now).tracks,
    ...projectAchievementTracks(ledger, data, [], now).archivedTracks,
  ].find((track) => track.id === id)!;
function record(data: AppData, ledger = initialAchievementTrackLedger(), date = now) {
  return recordAchievementTraining(ledger, data, drills, date);
}

test("twenty active cards begin at zero with first targets; every supported role has four cards", () => {
  const data = player();
  const result = projectAchievementTracks(initialAchievementTrackLedger(), data, [], now);
  assert.equal(result.tracks.length, 20);
  assert.equal(result.archivedTracks.length, 0);
  assert.equal(result.tracks.filter((track) => track.oneTime).length, 2);
  for (const track of result.tracks) {
    assert.equal(track.level, 0);
    assert.equal(track.current, null);
    assert.ok(track.next);
    assert.equal(track.progress, 0);
  }
  for (const detail of [
    "GK",
    "CB",
    "LB",
    "RB",
    "DM",
    "CM",
    "AM",
    "LW",
    "RW",
    "LM",
    "RM",
    "ST",
  ]) {
    data.profile.position =
      detail === "GK"
        ? "Goalkeeper"
        : ["CB", "LB", "RB"].includes(detail)
          ? "Defender"
          : ["LW", "RW", "ST"].includes(detail)
            ? "Forward"
            : "Midfielder";
    data.onboardingAnswers = { positionDetail: detail };
    assert.equal(activePositionTrackIds(data).length, 4);
    assert.equal(
      projectAchievementTracks(initialAchievementTrackLedger(), data, [], now).tracks
        .length,
      20,
    );
  }
  const catalog = new Set(drills.map((drill) => drill.id));
  for (const track of allAchievementTracks) {
    assert.notEqual(track.titleEn, track.titleEs);
    for (const id of track.drillIds ?? []) assert.ok(catalog.has(id), id);
  }
});
test("first, exact, overshoot and maximum drill levels use cumulative work on one card", () => {
  for (const [count, level, next] of [
    [1, 1, 10],
    [9, 1, 10],
    [10, 2, 25],
    [26, 3, 50],
    [300, 6, null],
  ] as const) {
    const data = player();
    data.history = Array.from({ length: count }, (_, i) =>
      session(`s-${i}`, at(2), "wall", 60),
    );
    const item = find(record(data), data, "drill-finisher");
    assert.equal(item.level, level);
    assert.equal(item.next?.target ?? null, next);
    assert.equal(item.value, count);
    assert.equal(item.complete, next === null);
    assert.equal(item.levels[0].earnedAt, at(2));
    assert.equal(item.levels.length, 6);
  }
});
test("threshold dates are first real crossings and remain stable through history trimming and older restores", () => {
  const data = player();
  data.history = Array.from({ length: 11 }, (_, i) => session(`s-${i}`, at(i + 2)));
  const ledger = record(data);
  assert.equal(find(ledger, data, "drill-finisher").current?.earnedAt, at(11));
  const older = { ...data, history: data.history.slice(0, 1) };
  const after = record(
    older,
    restoreAchievementTrackLedger(JSON.parse(JSON.stringify(ledger)), now),
  );
  assert.equal(find(after, older, "drill-finisher").value, 11);
  assert.equal(find(after, older, "drill-finisher").current?.earnedAt, at(11));
  assert.equal(find(record(data, after), data, "drill-finisher").value, 11);
  assert.equal(find(initialAchievementTrackLedger(), older, "drill-finisher").level, 0);
});
test("valid completed evidence deduplicates history and excludes partial, skipped, unbudgeted and future work", () => {
  const data = player();
  const good = session("good");
  data.history = [
    good,
    good,
    {
      ...session("partial"),
      completed: false,
      drills: [{ ...good.drills![0], status: "partial" }],
    },
    {
      ...session("skipped"),
      done: 0,
      skipped: 1,
      completed: false,
      drills: [{ ...good.drills![0], status: "skipped" }],
    },
    { ...session("budget"), seconds: 5 },
    session("future", "2999-01-01T12:00:00Z"),
  ];
  const ledger = record(data);
  assert.equal(find(ledger, data, "drill-finisher").value, 1);
  assert.equal(find(ledger, data, "session-finisher").value, 1);
  assert.equal(fullyCompletedSession({ ...good, completed: false }), false);
});
test("focused practice uses its immutable start snapshot and never reconstructs historical preferences", () => {
  const data = player();
  data.profile.goal = "Passing";
  const context = captureAchievementContext(data, new Date(at(2)));
  data.history = [{ ...session("focused"), achievementContext: context }, session("old")];
  data.profile.goal = "Dribbling";
  const ledger = record(data);
  assert.equal(find(ledger, data, "focused").value, 1);
  const roundtrip = readTrainingBackup(trainingBackup(data, now), drills);
  assert.deepEqual(roundtrip.history[0].achievementContext, context);
  assert.deepEqual(
    restoreAppData(JSON.stringify(data), drills, now.getTime()).history[0]
      .achievementContext,
    context,
  );
});
test("an interrupted session from an older version cannot acquire today's focus retroactively", () => {
  const data = player();
  data.profile.goal = "Passing";
  const fresh = makeSession(["wall"], 5, Date.parse(at(2)), drills);
  assert.ok(sessionAchievementContext(fresh, data, new Date(at(2))));
  const resumed = { ...fresh, elapsed: 60, blockElapsed: 60 };
  assert.equal(sessionAchievementContext(resumed, data, new Date(at(3))), undefined);
  data.history = [
    {
      ...session("old-active"),
      achievementContext: sessionAchievementContext(resumed, data, new Date(at(3))),
    },
  ];
  assert.equal(find(record(data), data, "focused").value, 0);
});
test("weaker-foot and two-foot finishing require reviewed explicit protocol evidence", () => {
  const data = player();
  data.profile.position = "Forward";
  data.onboardingAnswers = { positionDetail: "ST" };
  data.history = [
    session("generic", at(2), "finish-set-place", 60, 1),
    session("either", at(2), "finish-touch-wall", 60, 3),
    session("future-protocol", at(2), "finish-set-place", 60, 2),
  ];
  data.history[2].drills![0].version = 5;
  let ledger = record(data);
  assert.equal(find(ledger, data, "both-feet").value, 0);
  assert.equal(find(ledger, data, "role-two-foot-finishing").value, 0);
  data.history.push(
    session("explicit-both", at(2), "finish-set-place", 60, 2),
    session("explicit-weak", at(2), "weak", 60),
  );
  ledger = record(data, ledger);
  assert.equal(find(ledger, data, "both-feet").value, 1);
  assert.equal(find(ledger, data, "role-two-foot-finishing").value, 1);
});
test("weekly plan is fixed before required days; a later schedule edit and unknown old schedules cannot earn weeks", () => {
  const data = player();
  data.profile.days = ["Mon", "Wed"];
  let ledger = record(data, initialAchievementTrackLedger(), new Date(2026, 10, 2, 8));
  data.history = [session("mon", at(2))];
  ledger = record(data, ledger, new Date(at(2)));
  data.profile.days = ["Mon"];
  ledger = record(data, ledger, new Date(at(5)));
  assert.equal(find(ledger, data, "plan-keeper").value, 0);
  data.history.push(session("wed", at(4)));
  ledger = record(data, ledger, new Date(at(5)));
  assert.equal(find(ledger, data, "plan-keeper").value, 1);
  assert.equal(
    find(
      record(data, initialAchievementTrackLedger(), new Date(at(5))),
      data,
      "plan-keeper",
    ).value,
    0,
  );
});
test("scheduled streak ignores rest-day work, resets on missed scheduled days and retains the longest run", () => {
  const data = player();
  data.profile.days = ["Mon", "Wed", "Fri"];
  let ledger = record(data, initialAchievementTrackLedger(), new Date(2026, 10, 2, 8));
  data.history = [
    session("mon", at(2)),
    session("tue-rest", at(3)),
    session("wed", at(4)),
    session("fri", at(6)),
  ];
  ledger = record(data, ledger, new Date(at(6)));
  assert.equal(find(ledger, data, "on-a-roll").value, 3);
  ledger = record(data, ledger, new Date(2026, 10, 9, 8));
  data.history.push(session("next-mon", at(9)), session("next-fri", at(13)));
  ledger = record(data, ledger, new Date(at(13)));
  assert.equal(find(ledger, data, "on-a-roll").value, 4);
  data.profile.days = ["Mon"];
  ledger = record(data, ledger, new Date(at(14)));
  assert.equal(find(ledger, data, "on-a-roll").value, 4);
});
test("calendar weeks need full sessions and need not be consecutive", () => {
  const data = player();
  data.history = [
    session("one", at(2)),
    session("same", at(3)),
    session("two", at(23)),
    { ...session("partial", at(30)), completed: false },
  ];
  const ledger = record(data);
  assert.equal(find(ledger, data, "long-game").value, 2);
  assert.equal(find(ledger, data, "session-finisher").value, 3);
});
test("assessment/day caps and personal bests compare raw values within the same protocol", () => {
  const data = player();
  data.assessments = [
    { id: "baseline", date: at(2), skill: "pace", protocolVersion: 1, value: 4 },
    { id: "pb", date: at(3), skill: "pace", protocolVersion: 1, value: 3.8 },
    {
      id: "pb-again",
      date: new Date(Date.parse(at(3)) + 3600000).toISOString(),
      skill: "pace",
      protocolVersion: 1,
      value: 3.5,
    },
    { id: "worse", date: at(4), skill: "pace", protocolVersion: 1, value: 3.7 },
    { id: "next", date: at(5), skill: "pace", protocolVersion: 1, value: 3.4 },
    {
      id: "other-baseline",
      date: at(5),
      skill: "physical",
      protocolVersion: 1,
      value: 100,
    },
    { id: "other-pb", date: at(6), skill: "physical", protocolVersion: 1, value: 110 },
  ];
  data.assessments.push(data.assessments[0], {
    ...data.assessments[0],
    id: "future",
    date: "2999-01-01T00:00:00Z",
  });
  const ledger = record(data);
  assert.equal(find(ledger, data, "benchmark").value, 6);
  assert.equal(find(ledger, data, "personal-best").value, 3);
});
test("reflections count once per completed session, never match notes or unlinked notes", () => {
  const data = player();
  data.history = [session("full"), { ...session("partial"), completed: false }];
  data.practiceNotes = [
    {
      id: "note-one",
      date: at(3),
      kind: "training",
      focus: "Keep practicing",
      next: "",
      sessionId: "full",
    },
    {
      id: "note-two",
      date: at(4),
      kind: "training",
      focus: "Another note",
      next: "",
      sessionId: "full",
    },
    {
      id: "note-partial",
      date: at(3),
      kind: "training",
      focus: "A thought",
      next: "",
      sessionId: "partial",
    },
    { id: "note-unlinked", date: at(3), kind: "match", focus: "Match", next: "" },
  ];
  const ledger = record(data);
  assert.equal(find(ledger, data, "reflective-player").value, 1);
  assert.equal(find(ledger, data, "reflective-player").current?.earnedAt, at(3));
});
test("review needs a saved takeaway, real follows need success, and friend checks need a full saved session", () => {
  const data = player();
  let ledger = initialAchievementTrackLedger();
  const uuid = "9dfd72a2-7511-45bb-9a59-01de9d154455";
  const bad = [
    { type: "review", id: "clip", takeaway: " " },
    { type: "first-connection", id: uuid, followed: false, realPlayer: true },
    { type: "first-connection", id: "practice-one", followed: true, realPlayer: true },
    { type: "first-connection", id: uuid, followed: true, realPlayer: false },
    {
      type: "friend-check",
      id: "partial",
      session: { ...session("partial"), completed: false },
    },
  ] as const;
  for (const action of bad)
    assert.equal(recordAchievementActionInLedger(ledger, action, now), ledger);
  ledger = recordAchievementActionInLedger(
    ledger,
    { type: "review", id: "private-clip-path", takeaway: "Look up before the pass" },
    now,
  );
  ledger = recordAchievementActionInLedger(
    ledger,
    { type: "first-connection", id: uuid, followed: true, realPlayer: true },
    now,
  );
  ledger = recordAchievementActionInLedger(
    ledger,
    { type: "friend-check", id: "full", session: session("full") },
    now,
  );
  const again = recordAchievementActionInLedger(
    ledger,
    { type: "review", id: "private-clip-path", takeaway: "Edited takeaway" },
    now,
  );
  assert.equal(again, ledger);
  assert.equal(find(ledger, data, "film-student").value, 1);
  assert.equal(find(ledger, data, "first-connection").complete, true);
  assert.equal(find(ledger, data, "first-connection").next, null);
  assert.equal(find(ledger, data, "training-partner").complete, true);
  const raw = JSON.stringify(ledger);
  assert.ok(!raw.includes(uuid));
  assert.ok(!raw.includes("private-clip-path"));
  assert.ok(!raw.includes("Look up"));
});
test("role changes archive earned levels while relevant proven historical work remains available", () => {
  const data = player();
  data.profile.position = "Forward";
  data.onboardingAnswers = { positionDetail: "ST" };
  data.history = [session("finish", at(2), "finish-set-place", 60, 2)];
  const ledger = record(data);
  assert.equal(find(ledger, data, "role-finishing").level, 1);
  data.onboardingAnswers.positionDetail = "GK";
  data.profile.position = "Goalkeeper";
  const projected = projectAchievementTracks(ledger, data, [], now);
  assert.equal(projected.tracks.length, 20);
  assert.ok(
    projected.archivedTracks.some(
      (track) => track.id === "role-finishing" && track.level === 1,
    ),
  );
});
test("only activated position cards earn levels; a new role can use adequate past practice", () => {
  const data = player();
  data.onboardingAnswers = { positionDetail: "CM" };
  data.history = [session("pass"), session("turn", at(2), "turn")];
  let ledger = record(data);
  assert.equal(projectAchievementTracks(ledger, data, [], now).archivedTracks.length, 0);
  const active = new Set(activePositionTrackIds(data));
  assert.ok(
    Object.keys(ledger.earned)
      .filter((id) => id.startsWith("role-"))
      .every((id) => active.has(id.slice(0, id.lastIndexOf(":")))),
  );
  data.onboardingAnswers.positionDetail = "DM";
  ledger = record(data, ledger);
  assert.equal(find(ledger, data, "role-turning-away").level, 1);
  assert.ok(
    projectAchievementTracks(ledger, data, [], now).archivedTracks.some(
      (track) => track.id === "role-turning",
    ),
  );
});
test("a persisted position-only edit activates retrospective role awards and stale detailed roles cannot override it", async () => {
  const data = player();
  data.onboardingAnswers = { positionDetail: "CM" };
  data.history = [session("passing"), session("turn", at(2), "turn")];
  const memory = new Map([[APP_STORAGE_KEY, JSON.stringify(data)]]);
  const storage = {
    async getItem(key: string) {
      return memory.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      memory.set(key, value);
    },
    async removeItem(key: string) {
      memory.delete(key);
    },
  };
  const awards = createLocalStoreCore(
      { key: "awards", initial: initialAwardLedger, restore: restoreAwardLedger },
      storage,
    ),
    streak = createLocalStoreCore(
      { key: "streak", initial: initialStreakLedger, restore: restoreStreakLedger },
      storage,
    ),
    tracks = createLocalStoreCore(
      {
        key: achievementTrackLedgerKey,
        initial: initialAchievementTrackLedger,
        restore: restoreAchievementTrackLedger,
      },
      storage,
    );
  const recorder = createTrainingLifetimeRecorder(awards, streak, tracks),
    app = createAppStoreCore(storage, {
      onPersistedTransition: (before, after) =>
        achievementRelevantTransition(before, after)
          ? recorder.record(after, drills, now)
          : undefined,
    });
  await app.load();
  await recorder.record(app.getPersistedData(), drills, now);
  app.update((value) => ({
    ...value,
    onboardingAnswers: { ...value.onboardingAnswers, positionDetail: "DM" },
  }));
  await app.settled();
  assert.equal(find(tracks.get(), app.getPersistedData(), "role-turning-away").level, 1);
  app.update((value) => ({
    ...value,
    profile: { ...value.profile, position: "Goalkeeper" },
  }));
  await app.settled();
  assert.deepEqual(activePositionTrackIds(app.getPersistedData()), [
    "role-safe-hands",
    "role-keeper-footwork",
    "role-distribution",
    "role-shot-stopping",
  ]);
});
test("legacy IDs and dates survive migration; cloud-only awards never create durable new evidence or unrelated unlocks", () => {
  const data = player();
  data.history = [session("local")];
  const legacy = recordAwards(
    initialAwardLedger(),
    deriveAchievements(data, drills, now),
  );
  const ledger = recordAchievementTraining(
    initialAchievementTrackLedger(),
    data,
    drills,
    now,
    legacy,
  );
  assert.equal(ledger.earned["drill-finisher:1"], legacy.earned["drills:1"]);
  const empty = player();
  const remote = mergeSharedAchievements(
    deriveAchievements(empty, drills, now),
    [{ id: "drills:10", kind: "drills", target: 10, value: 250, earnedAt: at(2) }],
    now,
  );
  const projected = projectAchievementTracks(
    initialAchievementTrackLedger(),
    empty,
    remote,
    now,
  );
  const track = projected.tracks.find((item) => item.id === "drill-finisher")!;
  assert.equal(track.level, 2);
  assert.equal(track.value, 10);
  assert.equal(track.levels[2].earnedAt, null);
  assert.deepEqual(initialAchievementTrackLedger().earned, {});
  assert.equal(find(record(empty), empty, "drill-finisher").level, 0);
});
test("portable progress round-trips onto a fresh device, unions monotonically and remains backwards compatible", () => {
  const data = player();
  data.history = Array.from({ length: 10 }, (_, i) => session(`s-${i}`, at(2)));
  let ledger = record(data);
  ledger = recordAchievementActionInLedger(
    ledger,
    { type: "review", id: "clip", takeaway: "A real takeaway" },
    now,
  );
  const raw = trainingBackup(data, now, ledger),
    imported = readTrainingBackup(raw, drills);
  const restored = record(imported);
  assert.equal(
    projectAchievementTracks(
      initialAchievementTrackLedger(),
      imported,
      [],
      now,
    ).tracks.find((track) => track.id === "film-student")?.level,
    1,
  );
  assert.equal(find(restored, imported, "drill-finisher").value, 10);
  assert.equal(find(restored, imported, "film-student").value, 1);
  assert.deepEqual(restored.earned, ledger.earned);
  const old = readTrainingBackup(trainingBackup(data, now), drills);
  assert.equal(old.achievementProgress, undefined);
  const more = player();
  more.history = [...data.history, session("new", at(3))];
  const higher = record(more, ledger);
  assert.equal(
    find(mergeAchievementTrackLedgers(higher, restored), more, "drill-finisher").value,
    11,
  );
  assert.equal(JSON.parse(raw).training.achievementProgress, undefined);
});
test("portable training preserves a detailed role without exporting private onboarding reflections", () => {
  const data = player();
  data.onboardingAnswers = {
    positionDetail: "DM",
    name: "Private nickname",
    blocker: "Private reflection",
  };
  const raw = trainingBackup(data, now, record(data)),
    restored = readTrainingBackup(raw, drills);
  assert.deepEqual(activePositionTrackIds(restored), activePositionTrackIds(data));
  assert.equal(restored.achievementPositionDetail, "DM");
  assert.ok(!raw.includes("Private nickname"));
  assert.ok(!raw.includes("Private reflection"));
});
test("malformed and future portable evidence is sanitized without granting unsupported track IDs", () => {
  const raw = JSON.parse(trainingBackup(player(), now));
  raw.achievementProgress = {
    version: 1,
    practice: { bad: { date: "2999-01-01", day: "2026-99-99" } },
    weeks: { "2026-99-99": { days: ["Mon"], recordedAt: at(2) } },
    earned: { "unknown:1": at(2), "drill-finisher:1": "2999-01-01" },
    actions: {
      "first-connection:practice-one": {
        type: "first-connection",
        id: "practice-one",
        at: at(2),
      },
      "review:unreviewed-clip": { type: "review", id: "unreviewed-clip", at: at(2) },
      "friend-check:missing-session": {
        type: "friend-check",
        id: "missing-session",
        at: at(2),
      },
    },
  };
  const data = readTrainingBackup(JSON.stringify(raw), drills);
  assert.equal(find(record(data), data, "drill-finisher").level, 0);
  for (const id of ["first-connection", "film-student", "training-partner"])
    assert.equal(find(record(data), data, id).level, 0);
});
test("a failed feature write after committed restore is recoverable from persisted import proof after restart; reset clears it", async () => {
  const source = player();
  source.history = [session("earned")];
  let proof = record(source);
  proof = recordAchievementActionInLedger(
    proof,
    { type: "review", id: "clip", takeaway: "Saved" },
    now,
  );
  const raw = trainingBackup(source, now, proof),
    memory = new Map([[APP_STORAGE_KEY, JSON.stringify(player())]]);
  let failFeature = true;
  const storage = {
    async getItem(key: string) {
      return memory.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      if (failFeature && key === achievementTrackLedgerKey) throw Error("disk full");
      memory.set(key, value);
    },
    async removeItem(key: string) {
      memory.delete(key);
    },
  };
  const makeTracks = () =>
    createLocalStoreCore(
      {
        key: achievementTrackLedgerKey,
        initial: initialAchievementTrackLedger,
        restore: restoreAchievementTrackLedger,
      },
      storage,
    );
  const awards = createLocalStoreCore(
      { key: "awards", initial: initialAwardLedger, restore: restoreAwardLedger },
      storage,
    ),
    streak = createLocalStoreCore(
      { key: "streak", initial: initialStreakLedger, restore: restoreStreakLedger },
      storage,
    ),
    tracks = makeTracks();
  const recorder = createTrainingLifetimeRecorder(awards, streak, tracks),
    app = createAppStoreCore(storage, {
      onCommittedRestore: (after) => recorder.record(after, drills, now),
    });
  await app.load();
  await app.restoreTrainingBackup(raw);
  assert.ok(tracks.getSnapshot().error);
  assert.ok(JSON.parse(memory.get(APP_STORAGE_KEY)!).achievementProgress);
  failFeature = false;
  const restartedTracks = makeTracks(),
    restartedRecorder = createTrainingLifetimeRecorder(awards, streak, restartedTracks),
    restarted = createAppStoreCore(storage);
  await restarted.load();
  await restartedRecorder.record(restarted.getPersistedData(), drills, now);
  assert.equal(find(restartedTracks.get(), source, "film-student").value, 1);
  assert.equal(restartedTracks.getSnapshot().error, null);
  restartedRecorder.pause();
  await restartedTracks.reset();
  await restarted.reset();
  assert.deepEqual(restartedTracks.get(), initialAchievementTrackLedger());
  assert.equal(restarted.getPersistedData().achievementProgress, undefined);
});
