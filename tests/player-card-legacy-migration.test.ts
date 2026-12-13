import test from "node:test";
import assert from "node:assert/strict";
import { initialData, makeSession, type AppData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { skillProfile } from "../src/domain/skillProfile";
import {
  normalizePlayerCardStartingStats,
  playerCardRatings,
  startingStatsForOnboarding,
} from "../src/domain/playerCardRatings";
import { restoreAppData } from "../src/domain/storage";
import {
  APP_STORAGE_KEY,
  APP_RECOVERY_BACKUP_KEY,
  createAppStoreCore,
} from "../src/state/appStoreCore";

function legacy(): AppData {
  return {
    ...initialData(),
    onboarded: true,
    profile: { ...initialData().profile, position: "Defender" },
  };
}
function memory(raw: string) {
  const values = new Map([[APP_STORAGE_KEY, raw]]);
  const writes: string[] = [];
  return {
    values,
    writes,
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      writes.push(key);
      values.set(key, value);
    },
    removeItem: async (key: string) => {
      values.delete(key);
    },
  };
}
const card = (data: AppData) =>
  playerCardRatings(
    skillProfile(false, data.assessments),
    data.profile.startingOverall,
    data.profile.startingStats,
  );

test("known legacy roles redistribute fallback50 without requiring private onboarding answers", () => {
  const original = legacy();
  const changed = normalizePlayerCardStartingStats(original);
  assert.equal(changed.profile.startingOverall, 50);
  assert.deepEqual(
    changed.profile.startingStats,
    startingStatsForOnboarding(50, "Defender"),
  );
  assert.ok(
    changed.profile.startingStats!.defending > 50 &&
      changed.profile.startingStats!.physical > 50,
  );
  assert.equal(card(changed).overall, 50);
  assert.equal(changed.history, original.history);
  assert.equal(changed.assessments, original.assessments);
  assert.equal(normalizePlayerCardStartingStats(changed), changed);
  for (const experience of ["New to training", "Some experience"]) {
    assert.equal(
      normalizePlayerCardStartingStats({
        ...original,
        profile: { ...original.profile, experience },
      }).profile.startingOverall,
      50,
    );
  }
  const guest = { ...original, onboarded: false };
  assert.equal(normalizePlayerCardStartingStats(guest), guest);
  const unknown = { ...original, profile: { ...original.profile, position: undefined } };
  assert.equal(normalizePlayerCardStartingStats(unknown), unknown);
});

test("explicit saved experience recovers missing baselines while existing baselines win", () => {
  for (const [playingLevel, years, expected] of [
    ["Beginner", "5+ years", 20],
    ["Developing", "5+ years", 30],
    ["Intermediate", "5+ years", 40],
    ["Advanced", "Less than 1 year", 50],
    [undefined, "Less than 1 year", 20],
    [undefined, "1–2 years", 30],
    [undefined, "2–5 years", 40],
    [undefined, "5+ years", 50],
  ] as const) {
    const source: AppData = { ...legacy(), onboardingAnswers: { playingLevel, years } };
    assert.equal(
      normalizePlayerCardStartingStats(source).profile.startingOverall,
      expected,
    );
    const retained = {
      ...source,
      profile: { ...source.profile, startingOverall: 40 as const },
    };
    assert.equal(normalizePlayerCardStartingStats(retained).profile.startingOverall, 40);
  }
});

test("valid frozen values and actual measured scores including zero remain authoritative", () => {
  const uniform = {
    pace: 50,
    shooting: 50,
    passing: 50,
    dribbling: 50,
    defending: 50,
    physical: 50,
  };
  const frozen = {
    ...legacy(),
    profile: {
      ...legacy().profile,
      startingOverall: 50 as const,
      startingStats: uniform,
    },
  };
  assert.equal(normalizePlayerCardStartingStats(frozen), frozen);
  const vector = startingStatsForOnboarding(30, "Forward");
  for (const startingOverall of [undefined, 50 as const]) {
    const recovered = normalizePlayerCardStartingStats({
      ...legacy(),
      profile: { ...legacy().profile, startingOverall, startingStats: vector },
    });
    assert.equal(recovered.profile.startingStats, vector);
    assert.equal(recovered.profile.startingOverall, 30);
    assert.deepEqual(
      restoreAppData(JSON.stringify(recovered), drills).profile.startingStats,
      vector,
    );
  }
  const assessed: AppData = {
    ...legacy(),
    assessments: [
      {
        id: "zero",
        date: "2026-12-13T12:00:00Z",
        skill: "passing",
        protocolVersion: 1,
        value: 0,
      },
    ],
  };
  const normalized = normalizePlayerCardStartingStats(assessed);
  assert.equal(card(normalized).skills.find((s) => s.id === "passing")!.rating, 0);
  assert.equal(normalized.assessments, assessed.assessments);
  // A tested50 is distinct from a starting50 and does not become a weakness score.
  const measured: AppData = {
    ...legacy(),
    assessments: [
      {
        id: "measured50",
        date: "2026-12-13T12:00:00Z",
        skill: "passing",
        protocolVersion: 1,
        value: 10,
      },
    ],
  };
  assert.equal(
    card(normalizePlayerCardStartingStats(measured)).skills.find(
      (s) => s.id === "passing",
    )!.rating,
    50,
  );
});

test("cold legacy load preserves exact recovery raw and writes only frozen starting fields once", async () => {
  const source = {
    ...legacy(),
    active: makeSession(["sole"], 15),
    history: [
      {
        id: "retained",
        date: "2026-12-12T12:00:00Z",
        seconds: 90,
        done: 1,
        skipped: 0,
        total: 1,
        completed: true,
      },
    ],
    unknownLegacyMetadata: { retained: true },
  };
  const raw = JSON.stringify(source, null, 2);
  const storage = memory(raw);
  const store = createAppStoreCore(storage);
  await store.load();
  assert.equal(store.getSnapshot().recovery, false);
  assert.equal(storage.values.get(APP_RECOVERY_BACKUP_KEY), raw);
  const saved = JSON.parse(storage.values.get(APP_STORAGE_KEY)!);
  assert.deepEqual(saved, {
    ...source,
    profile: {
      ...source.profile,
      startingOverall: 50,
      startingStats: startingStatsForOnboarding(50, "Defender"),
    },
  });
  assert.equal(storage.writes.filter((k) => k === APP_STORAGE_KEY).length, 1);
  assert.equal(storage.writes[0], APP_RECOVERY_BACKUP_KEY);
  await store.load();
  assert.equal(storage.writes.filter((k) => k === APP_STORAGE_KEY).length, 1);
  assert.deepEqual(
    store.getPersistedData().profile.startingStats,
    saved.profile.startingStats,
  );
});

test("mounted legacy snapshot upgrades through ordinary persisted transition once without a reload", async () => {
  const storage = memory(JSON.stringify(initialData()));
  const transitions: AppData[] = [];
  const store = createAppStoreCore(storage, {
    onPersistedTransition: (_before, after) => {
      transitions.push(after);
    },
  });
  await store.load();
  // Synthetic equivalent of a store retained from the older app code by Fast Refresh.
  store.update(() => legacy());
  await store.settled();
  const beforeWrites = storage.writes.filter((k) => k === APP_STORAGE_KEY).length;
  for (let i = 0; i < 5; i++) {
    const snapshot = store.getSnapshot();
    if (normalizePlayerCardStartingStats(snapshot.data) !== snapshot.data)
      store.update(normalizePlayerCardStartingStats);
    await store.settled();
  }
  assert.equal(
    storage.writes.filter((k) => k === APP_STORAGE_KEY).length,
    beforeWrites + 1,
  );
  assert.ok(store.getPersistedData().profile.startingStats);
  assert.ok(transitions.at(-1)!.profile.startingStats);
  assert.ok(
    [...storage.values].some(
      ([key, value]) => key !== APP_STORAGE_KEY && value === JSON.stringify(legacy()),
    ),
  );
});

test("failed migration persistence retains original source and cannot publish uncommitted stats", async () => {
  const raw = JSON.stringify(legacy());
  const storage = memory(raw);
  const write = storage.setItem;
  storage.setItem = async (key, value) => {
    if (key === APP_STORAGE_KEY) throw Error("disk full");
    await write(key, value);
  };
  const store = createAppStoreCore(storage);
  await store.load();
  assert.equal(store.getSnapshot().recovery, true);
  assert.equal(store.getPersistedData().profile.startingStats, undefined);
  assert.equal(storage.values.get(APP_STORAGE_KEY), raw);
  assert.equal(storage.values.get(APP_RECOVERY_BACKUP_KEY), raw);
});

test("nondefault legacy focus applies only without explicit saved needs", () => {
  const source: AppData = {
    ...legacy(),
    profile: { ...legacy().profile, goal: "Passing" },
  };
  const normalized = normalizePlayerCardStartingStats(source);
  assert.ok(normalized.profile.startingStats!.passing < 50);
  const explicitUnsure = {
    ...source,
    onboardingAnswers: {
      helpAreas: ["not-sure" as const],
      priority: "not-sure" as const,
    },
  };
  assert.deepEqual(
    normalizePlayerCardStartingStats(explicitUnsure).profile.startingStats,
    startingStatsForOnboarding(50, "Defender"),
  );
  const explicitFinishing = {
    ...source,
    onboardingAnswers: {
      helpAreas: ["finishing" as const],
      priority: "finishing" as const,
    },
  };
  assert.deepEqual(
    normalizePlayerCardStartingStats(explicitFinishing).profile.startingStats,
    startingStatsForOnboarding(50, "Defender", explicitFinishing.onboardingAnswers),
  );
});

test("mounted invalid-vector and frozen-baseline repairs back up exact source before saving", async () => {
  for (const profile of [
    {
      ...legacy().profile,
      startingStats: { pace: 50 } as AppData["profile"]["startingStats"],
    },
    { ...legacy().profile, startingStats: startingStatsForOnboarding(30, "Forward") },
  ]) {
    const storage = memory(JSON.stringify(initialData()));
    const store = createAppStoreCore(storage);
    await store.load();
    const source = { ...legacy(), profile };
    store.update(() => source);
    await store.settled();
    const original = JSON.stringify(source);
    const count = storage.writes.length;
    store.update(normalizePlayerCardStartingStats);
    await store.settled();
    const added = storage.writes.slice(count);
    assert.ok(added[0].startsWith(APP_RECOVERY_BACKUP_KEY));
    assert.equal(added.at(-1), APP_STORAGE_KEY);
    assert.ok(
      [...storage.values].some(
        ([key, value]) => key !== APP_STORAGE_KEY && value === original,
      ),
    );
    assert.deepEqual(store.getPersistedData(), normalizePlayerCardStartingStats(source));
  }
});

test("mounted migration primary failure leaves persisted snapshot and publication unchanged", async () => {
  const storage = memory(JSON.stringify(initialData()));
  const transitions: AppData[] = [];
  const store = createAppStoreCore(storage, {
    onPersistedTransition: (_before, after) => {
      transitions.push(after);
    },
  });
  await store.load();
  store.update(() => legacy());
  await store.settled();
  const raw = storage.values.get(APP_STORAGE_KEY);
  const count = transitions.length;
  const write = storage.setItem;
  storage.setItem = async (key, value) => {
    if (key === APP_STORAGE_KEY) throw Error("disk full");
    await write(key, value);
  };
  store.update(normalizePlayerCardStartingStats);
  await store.settled();
  assert.match(store.getSnapshot().error!, /could not be saved/);
  assert.equal(store.getPersistedData().profile.startingStats, undefined);
  assert.equal(storage.values.get(APP_STORAGE_KEY), raw);
  assert.equal(transitions.length, count);
});
