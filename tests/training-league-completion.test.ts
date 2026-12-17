import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import {
  advance,
  initialData,
  makeSession,
  recap,
  tick,
  type Active,
  type AppData,
} from "../src/domain/model";
import {
  advancePractice,
  samePracticeBlock,
  skipPracticeSegment,
} from "../src/domain/practiceActions";
import { startPracticeSets } from "../src/domain/practiceSets";
import {
  finalPracticeBlockEnded,
  finalPracticeResult,
  finishPracticeData,
  practiceBlockEnded,
} from "../src/domain/practiceCompletion";
import { trainingChecklist } from "../src/domain/trainingChecklist";
import { projectTrainingDay } from "../src/domain/trainingWeekPlan";
import { practiceEvents, sharedPracticeEvents } from "../src/progression/engine";
import { weeklyPractice } from "../src/social/achievements";
import {
  hasUnsubmittedPractice,
  hasWeeklySharedPractice,
  leagueSavePending,
  leagueScreenState,
} from "../src/social/leagueScreenState";
import { APP_STORAGE_KEY, createAppStoreCore } from "../src/state/appStoreCore";
import { practiceEventsToSync } from "../src/social/networkSync";
import type { SharedLeague } from "../src/social/networkTypes";
import { initialAwardLedger } from "../src/social/awardLedger";
import { initialStreakLedger } from "../src/social/trainingStreak";
import { initialAchievementTrackLedger } from "../src/social/achievementTrackLedger";
import { createTrainingLifetimeRecorder } from "../src/social/lifetimeCore";
import {
  playerProgressPublication,
  publishSharedPlayerProgress,
} from "../src/social/playerProgressPublication";

const now = new Date("2026-12-12T20:00:00Z");
const ids = ["inside", "sole", "weak"];
function completedTraining() {
  let at = now.getTime() - 600_000;
  let active = makeSession(ids, 10, at, drills);
  for (let index = 0; index < ids.length; index++) {
    active = { ...active, phase: "timer", warmed: true, running: true, last: at };
    at += active.duration * 1000;
    active = tick(active, at);
    assert.equal(active.remaining, 0);
    active = advance(active, false, at);
  }
  return recap(active, at);
}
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
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

/** Execute the actual provider hook with deterministic persistence and RPC edges. */
function provider(
  data: AppData,
  publication?: { commit?: Promise<void>; baseline?: Promise<void> },
) {
  let liveData = data;
  const source = ts.createSourceFile(
    "provider.tsx",
    readFileSync("src/social/SocialProvider.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const fn = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "useSharedPlayers",
  );
  assert.ok(fn);
  const script = ts.transpileModule(fn.getText(source), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let cursor = 0,
    dirty = true;
  const hooks: any[] = [];
  let effects: (() => void)[] = [];
  const same = (a?: unknown[], b?: unknown[]) =>
    !!a && !!b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  let ledger = {
    ready: true,
    resetting: false,
    error: null as string | null,
    data: { events: {} as Record<string, string> },
  };
  let featureEpoch = 0,
    accountRevision = 1;
  let savedStreak = initialStreakLedger();
  let awards = {
    ready: true,
    resetting: false,
    error: null as string | null,
    data: initialAwardLedger(),
  };
  let tracks = {
    ready: true,
    resetting: false,
    error: null as string | null,
    data: initialAchievementTrackLedger(),
  };
  const publicationCalls: { action: string; body: any }[] = [];
  const published: any[] = [];
  const publicationStore = <T>(get: () => T, set: (value: T) => void) => ({
    load: async () => {},
    get,
    update: async (change: (value: T) => T) => {
      await publication?.commit;
      set(change(get()));
      dirty = true;
      return true;
    },
  });
  const lifetime = createTrainingLifetimeRecorder(
    publicationStore(
      () => awards.data,
      (data) => {
        awards = { ...awards, data };
      },
    ),
    publicationStore(
      () => savedStreak,
      (data) => {
        savedStreak = data;
        ledger = { ...ledger, data };
      },
    ),
    publicationStore(
      () => tracks.data,
      (data) => {
        tracks = { ...tracks, data };
      },
    ),
  );
  let league = unranked;
  let leagueError = false;
  let profileListed = true;
  const requests: ReturnType<typeof deferred<unknown>>[] = [];
  const uploads: ReturnType<typeof practiceEvents>[] = [];
  const connection = {
    eligible: true,
    configured: true,
    loading: false,
    error: "",
    user: { id: "test-owner", verified: true, email: "test@example.invalid" },
  };
  const scope = {
    // Avatar publication has its own account/persistence boundary tests.
    useAvatarPublication: () => false,
    useApp: () => ({
      data: liveData,
      savedData: data,
      catalog: drills,
      loading: false,
      recovery: false,
      lifetimeClock: now,
    }),
    useSocialConnection: (age: string | undefined) => {
      const eligible = age === "adult" || age === "13to17";
      return { ...connection, eligible, user: eligible ? connection.user : null };
    },
    streakStore: {
      useStore: () => ledger,
      getSnapshot: () => ledger,
      getGeneration: () => featureEpoch,
      readPersisted: async () =>
        ledger.ready && !ledger.resetting && !ledger.error ? savedStreak : null,
    },
    awardStore: {
      useStore: () => awards,
      getSnapshot: () => awards,
      getGeneration: () => featureEpoch,
      readPersisted: async () =>
        awards.ready && !awards.resetting && !awards.error ? awards.data : null,
    },
    achievementTrackStore: {
      useStore: () => tracks,
      getSnapshot: () => tracks,
      getGeneration: () => featureEpoch,
      readPersisted: async () =>
        tracks.ready && !tracks.resetting && !tracks.error ? tracks.data : null,
    },
    trainingLifetime: lifetime,
    playerProgressPublication,
    publishSharedPlayerProgress,
    socialConnection: publication
      ? {
          getRevision: () => accountRevision,
          assertAccess: (scope: number) => {
            if (scope !== accountRevision) throw Error("account changed");
          },
          call: async (action: string, body: any) => {
            publicationCalls.push({ action, body });
            if (action === "getPlayerProgressPublication") {
              await publication.baseline;
              return { revision: 0 };
            }
            published.push(body.summary);
            return { revision: 1, status: "saved" };
          },
        }
      : null,
    practiceEvents,
    sharedPracticeEvents,
    practiceEventsToSync,
    Date: class extends Date {
      constructor(value?: number | string) {
        super(value ?? now.getTime());
      }
    },
    socialNetwork: {
      getPlayer: async (id: string) => ({ id, listed: profileListed }),
      getWeeklyLeague: async () => {
        if (leagueError) throw Error("League unavailable");
        return league;
      },
      listAchievements: async () => [],
      syncPractice: (events: ReturnType<typeof practiceEvents>) => {
        uploads.push(events);
        const request = deferred<unknown>();
        requests.push(request);
        return request.promise;
      },
    },
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = initial;
      return [
        hooks[index],
        (change: any) => {
          const next = typeof change === "function" ? change(hooks[index]) : change;
          if (!Object.is(hooks[index], next)) {
            hooks[index] = next;
            dirty = true;
          }
        },
      ];
    },
    useRef: (initial: unknown) => {
      const index = cursor++;
      return (hooks[index] ??= { current: initial });
    },
    useCallback: (callback: unknown, deps: unknown[]) => {
      const index = cursor++;
      if (!same(hooks[index]?.deps, deps)) hooks[index] = { callback, deps };
      return hooks[index].callback;
    },
    useEffect: (effect: () => unknown, deps: unknown[]) => {
      const index = cursor++;
      if (same(hooks[index]?.deps, deps)) return;
      const previous = hooks[index];
      hooks[index] = { deps };
      effects.push(() => {
        previous?.cleanup?.();
        hooks[index].cleanup = effect();
      });
    },
  };
  const render = new Function(
    ...Object.keys(scope),
    `${script}; return useSharedPlayers;`,
  )(...Object.values(scope));
  let value: any;
  return {
    uploads,
    requests,
    publicationCalls,
    published,
    get value() {
      return value;
    },
    set data(next: AppData) {
      data = next;
      liveData = next;
      dirty = true;
    },
    set liveData(next: AppData) {
      liveData = next;
      dirty = true;
    },
    set savedData(next: AppData) {
      data = next;
      dirty = true;
    },
    set ledger(next: typeof ledger) {
      ledger = next;
      savedStreak = { ...savedStreak, events: next.data.events };
      dirty = true;
    },
    resetFeatures() {
      featureEpoch++;
      ledger = { ...ledger, resetting: true };
      dirty = true;
    },
    switchAccount(id: string, listed = true) {
      accountRevision++;
      profileListed = listed;
      connection.user = { ...connection.user, id };
      dirty = true;
    },
    set league(next: SharedLeague) {
      league = next;
    },
    set leagueError(next: boolean) {
      leagueError = next;
    },
    async settle() {
      for (let turn = 0; turn < 40; turn++) {
        if (dirty) {
          dirty = false;
          cursor = 0;
          effects = [];
          value = render();
          for (const effect of effects) effect();
        }
        await Promise.resolve();
      }
      return value;
    },
  };
}
function savedData(): AppData {
  const data = initialData();
  return {
    ...data,
    onboarded: true,
    profile: { ...data.profile, ageBand: "adult" },
    history: [completedTraining()],
  };
}

test("actual provider shows the official cohort before training and refreshes without publishing practice", async () => {
  const data = { ...savedData(), history: [], active: null };
  const app = provider(data);
  const first = {
    ...unranked,
    status: "active" as const,
    cohortId: "official-zero-training-cohort",
    personalRank: 15,
    personalXp: 0,
    participantCount: 15,
  };
  app.league = first;
  await app.settle();
  assert.equal(leagueScreenState(app.value), "active");
  assert.equal(app.value.league.personalXp, 0);
  assert.equal(app.uploads.length, 0);
  app.value.refresh();
  await app.settle();
  assert.equal(app.value.league.cohortId, first.cohortId);
  assert.equal(app.uploads.length, 0);
  app.league = { ...first, cohortId: "official-next-week", start: first.end };
  app.value.refresh();
  await app.settle();
  assert.equal(leagueScreenState(app.value), "active");
  assert.equal(app.value.league.cohortId, "official-next-week");
  assert.equal(app.value.league.personalXp, 0);
  assert.equal(app.uploads.length, 0);
  assert.deepEqual(data.history, []);
  assert.equal(data.active, null);
});

test("failed zero-training League reads expose retry and recover without invented practice", async () => {
  const app = provider({ ...savedData(), history: [], active: null });
  app.leagueError = true;
  await app.settle();
  assert.equal(leagueScreenState(app.value), "error");
  assert.equal(app.value.league, null);
  assert.equal(app.uploads.length, 0);
  app.leagueError = false;
  app.league = { ...unranked, status: "active", cohortId: "official", personalRank: 15, participantCount: 15 };
  app.value.refresh();
  await app.settle();
  assert.equal(leagueScreenState(app.value), "active");
  assert.equal(app.value.league.personalXp, 0);
  assert.equal(app.uploads.length, 0);
});

test("actual provider publishes listed owner's canonical display only after lifetime writes commit", async () => {
  const commit = deferred<void>();
  const app = provider(savedData(), { commit: commit.promise });
  await app.settle();
  assert.equal(
    app.publicationCalls.length,
    0,
    "no baseline or publication before local feature commits",
  );
  commit.resolve();
  await app.settle();
  await app.settle();
  assert.equal(app.published.length, 1);
  assert.ok(app.published[0].totalXp > 0);
  assert.ok(
    app.published[0].earnedAchievements.some(
      (award: any) => award.trackId === "drill-finisher",
    ),
  );
  assert.equal(app.published[0].playerCard.tested, 0);
});
test("actual provider does not publish from unready/reset stores or an old account queued behind local writes", async () => {
  const unready = provider(savedData(), {});
  unready.ledger = { ready: false, resetting: false, error: null, data: { events: {} } };
  await unready.settle();
  assert.equal(unready.publicationCalls.length, 0);
  const resetting = provider(savedData(), {});
  resetting.resetFeatures();
  await resetting.settle();
  assert.equal(resetting.publicationCalls.length, 0);
  const commit = deferred<void>();
  const switched = provider(savedData(), { commit: commit.promise });
  await switched.settle();
  switched.switchAccount("next-owner", false);
  await switched.settle();
  commit.resolve();
  await switched.settle();
  await switched.settle();
  assert.equal(
    switched.published.length,
    0,
    "queued previous owner's snapshot never publishes under the replacement account",
  );
});
test("actual provider reports unavailable display publication separately from qualifying League uploads", async () => {
  const baseline = deferred<void>();
  const app = provider(savedData(), { baseline: baseline.promise });
  await app.settle();
  await app.settle();
  baseline.reject(Error("profile summary backend unavailable"));
  await app.settle();
  assert.equal(app.value.progressPublicationError, true);
  assert.equal(app.value.syncError, false);
  assert.equal(app.uploads.length, 1);
  assert.equal(leagueScreenState({ ...app.value, hasWeeklyPractice: true }), "syncing");
});
test("actual provider cancels standalone feature reset during baseline without breaking League sync", async () => {
  const baseline = deferred<void>();
  const app = provider(savedData(), { baseline: baseline.promise });
  await app.settle();
  await app.settle();
  assert.ok(
    app.publicationCalls.some((call) => call.action === "getPlayerProgressPublication"),
  );
  app.resetFeatures();
  await app.settle();
  baseline.resolve();
  await app.settle();
  assert.equal(app.published.length, 0);
  assert.equal(app.value.syncError, false);
  assert.equal(
    app.uploads.length,
    1,
    "display invalidation does not retract accepted-practice upload",
  );
});

function screen(
  app: ReturnType<typeof provider>,
  store: ReturnType<typeof createAppStoreCore>,
) {
  const live = store.getData();
  const saved = store.getPersistedData();
  return leagueScreenState({
    ...app.value,
    hasWeeklyPractice: hasWeeklySharedPractice(saved, drills, now),
    hasUnsubmittedPractice: hasUnsubmittedPractice(live.active),
    localSavePending: leagueSavePending(live, saved, drills, now),
    localSaveError: !!store.getSnapshot().error,
  });
}

/** Exercise the shipped handoff handlers, including the final-block guard. */
function practiceControls(store: ReturnType<typeof createAppStoreCore>) {
  const source = ts.createSourceFile(
    "practice.tsx",
    readFileSync("src/screens/Practice.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const fn = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "Practice",
  );
  assert.ok(fn?.body);
  const handlers = fn.body.statements.filter(
    (node) =>
      ts.isVariableStatement(node) &&
      node.declarationList.declarations.some((declaration) =>
        ["finish", "next"].includes(declaration.name.getText(source)),
      ),
  );
  assert.equal(handlers.length, 2);
  const script = ts.transpileModule(
    handlers.map((node) => node.getText(source)).join("\n"),
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  const routes: string[] = [];
  const scope = {
    a: store.getData().active,
    clock: {
      current: () => store.getData().active,
      commit: (active: Active | null) => store.update((data) => ({ ...data, active })),
    },
    samePracticeBlock,
    practiceBlockEnded,
    finishPracticeData: (data: AppData, expected: Active, finished: Active) =>
      finishPracticeData(data, expected, finished, now.getTime()),
    recap: (active: Active) => recap(active, now.getTime()),
    advancePractice: (live: Active | null, visible: Active, skip = false) =>
      advancePractice(live, visible, skip, now.getTime()),
    update: store.update,
    navigation: { replace: (route: string) => routes.push(route) },
    exitBypass: { current: false },
    exitPrompt: { current: false },
    skipPrompt: { current: null },
  };
  const controls = new Function(...Object.keys(scope), `${script}; return { next, finish };`)(
    ...Object.values(scope),
  );
  const expected = store.getData().active!;
  return {
    next: () =>
      finalPracticeBlockEnded(expected)
        ? controls.finish(finalPracticeResult(expected, now.getTime()), expected)
        : controls.next(expected),
    routes,
  };
}

function completedSetDrill(ids = ["inside"], skipFirstWork = false) {
  let active: Active = makeSession(ids, 5, now.getTime() - 600_000, drills);
  active = {
    ...startPracticeSets(active, active.snapshots?.[ids[0]].target),
    phase: "timer",
    warmed: true,
    running: true,
  };
  if (skipFirstWork) active = skipPracticeSegment(active, active, active.last)!;
  while (active.remaining > 0) {
    active = tick(
      active,
      active.last + (active.setClock?.remaining ?? active.remaining) * 1000,
    );
  }
  return active;
}

test("natural full-drill completion flows once into Today and qualifying League events", () => {
  const data = savedData();
  const history = data.history[0];
  assert.equal(history.drills?.length, 3);
  assert.equal(history.completed, true);
  assert.deepEqual(
    history.drills?.map((row) => row.status),
    ["done", "done", "done"],
  );
  const day = projectTrainingDay(data, drills, now, now);
  const checklist = trainingChecklist(data, day.ids, now);
  assert.deepEqual(day.ids, ids);
  assert.equal(checklist.completed, 3);
  assert.equal(checklist.total, 3);
  assert.equal(weeklyPractice(data, drills, now).drills, 3);
  assert.equal(practiceEvents([...data.history, history], drills, now).length, 3);
});

test("persisted completed work submits despite a missing auxiliary day and waits for real standings", async () => {
  const app = provider(savedData());
  await app.settle();
  assert.equal(app.uploads.length, 1);
  assert.equal(app.uploads[0].length, 3);
  assert.ok(
    app.uploads[0].every((event) => event.day === event.date.toLocaleDateString("en-CA")),
  );
  assert.equal(leagueScreenState({ ...app.value, hasWeeklyPractice: true }), "syncing");
  app.requests[0].resolve({ accepted: 3, weeklyXp: 42 });
  await app.settle();
  assert.equal(
    leagueScreenState({ ...app.value, hasWeeklyPractice: true }),
    "error",
    "unranked after a completed upload is retryable, never an instruction to repeat training",
  );
  app.league = {
    ...unranked,
    status: "active",
    cohortId: "real-cohort",
    personalRank: 1,
    personalXp: 42,
    participantCount: 1,
  };
  app.value.refresh();
  await app.settle();
  assert.equal(leagueScreenState({ ...app.value, hasWeeklyPractice: true }), "active");
  assert.equal(app.uploads.length, 1);
  app.ledger = {
    ready: true,
    resetting: false,
    error: null,
    data: { events: { [app.uploads[0][0].id]: "2026-12-11" } },
  };
  await app.settle();
  assert.equal(
    app.uploads.length,
    1,
    "late lifetime hydration cannot duplicate the upload",
  );
});

test("an unresolved auxiliary ledger cannot block saved training and real league admission", async () => {
  const app = provider(savedData());
  app.ledger = { ready: false, resetting: false, error: null, data: { events: {} } };
  await app.settle();
  assert.equal(app.uploads.length, 1);
  assert.equal(leagueScreenState({ ...app.value, hasWeeklyPractice: true }), "syncing");
  app.league = {
    ...unranked,
    status: "active",
    cohortId: "real-cohort",
    personalRank: 1,
    personalXp: 42,
    participantCount: 1,
  };
  app.requests[0].resolve({ accepted: 3, weeklyXp: 42 });
  await app.settle();
  assert.equal(leagueScreenState({ ...app.value, hasWeeklyPractice: true }), "active");
  assert.equal(app.uploads.length, 1);
});

test("available original ledger days survive errors, while reset still fences uploads", async () => {
  const app = provider(savedData());
  const event = practiceEvents(savedData().history, drills, now)[0];
  app.ledger = {
    ready: true,
    resetting: false,
    error: "Write failed",
    data: { events: { [event.id]: "2026-12-11" } },
  };
  await app.settle();
  assert.equal(app.uploads[0][0].day, "2026-12-11");
  assert.ok(app.uploads[0].slice(1).every((event) => !!event.day));
  const failedRead = provider(savedData());
  failedRead.ledger = {
    ready: false,
    resetting: false,
    error: "Read failed",
    data: { events: {} },
  };
  await failedRead.settle();
  assert.equal(failedRead.uploads.length, 1);
  const resetting = provider(savedData());
  resetting.ledger = {
    ready: false,
    resetting: true,
    error: null,
    data: { events: {} },
  };
  await resetting.settle();
  assert.equal(resetting.uploads.length, 0);
});

test("upload failure exposes retry and resubmits stable event IDs without invented credit", async () => {
  const app = provider(savedData());
  await app.settle();
  app.requests[0].reject(new Error("offline"));
  await app.settle();
  assert.equal(app.value.syncError, true);
  assert.equal(leagueScreenState({ ...app.value, hasWeeklyPractice: true }), "error");
  app.value.refresh();
  await app.settle();
  assert.equal(app.uploads.length, 2);
  assert.deepEqual(app.uploads[1], app.uploads[0]);
  assert.equal(leagueScreenState({ ...app.value, hasWeeklyPractice: true }), "syncing");
  app.requests[1].resolve({ accepted: 3, weeklyXp: 42 });
  await app.settle();
  assert.equal(app.value.syncError, false);
});

test("a persisted complete drill submits while its remaining session stays resumable", async () => {
  const data = savedData();
  const active = {
    ...makeSession(ids, 10, now.getTime()),
    phase: "timer" as const,
    remaining: 0,
    elapsed: 160,
    blockElapsed: 160,
  };
  const app = provider({ ...data, history: [], active });
  await app.settle();
  assert.equal(hasUnsubmittedPractice(active), true);
  assert.equal(app.uploads.length, 1);
  assert.equal(app.uploads[0].length, 1);
  assert.equal(
    leagueScreenState({ ...app.value, hasUnsubmittedPractice: true }),
    "syncing",
  );
  assert.equal(hasUnsubmittedPractice({ ...active, remaining: 10 }), true);
  assert.equal(hasUnsubmittedPractice({ ...active, skippedWork: [30] }), true);
});

test("finish waits for the real write; a failed write retries before upload and admission", async () => {
  const initial = { ...savedData(), history: [] };
  let raw = JSON.stringify(initial);
  const backups = new Map<string, string>();
  let write = deferred<void>();
  let app: ReturnType<typeof provider> | undefined;
  const store = createAppStoreCore(
    {
      getItem: async (key) =>
        key === APP_STORAGE_KEY ? raw : (backups.get(key) ?? null),
      setItem: async (key, value) => {
        if (key !== APP_STORAGE_KEY) {
          backups.set(key, value);
          return;
        }
        await write.promise;
        raw = value;
      },
      removeItem: async () => {},
    },
    {
      onPersistedTransition: (_before, after) => {
        if (app) app.savedData = after;
      },
    },
  );
  await store.load();
  app = provider(store.getPersistedData());
  await app.settle();
  assert.equal(screen(app, store), "error");
  store.update((data) => ({ ...data, history: [...data.history, completedTraining()] }));
  app.liveData = store.getData();
  await app.settle();
  assert.equal(screen(app, store), "saving");
  assert.equal(app.uploads.length, 0, "uncommitted work never reaches the network");
  write.reject(new Error("disk full"));
  await store.settled();
  await app.settle();
  assert.equal(screen(app, store), "saveError");
  assert.equal(app.uploads.length, 0);
  assert.equal(JSON.parse(raw).history.length, 0);
  assert.equal(
    store.getData().history.length,
    1,
    "live completion is retained for retry",
  );
  write = deferred<void>();
  const retry = store.retry();
  write.resolve();
  await retry;
  await app.settle();
  assert.equal(store.getSnapshot().error, null);
  assert.equal(JSON.parse(raw).history.length, 1);
  assert.equal(app.uploads.length, 1);
  assert.equal(screen(app, store), "syncing");
  app.league = {
    ...unranked,
    status: "active",
    cohortId: "real-cohort",
    personalRank: 1,
    personalXp: 42,
    participantCount: 1,
  };
  app.requests[0].resolve({ accepted: 3, weeklyXp: 42 });
  await app.settle();
  assert.equal(screen(app, store), "active");
});

test("unsaved profile eligibility changes wait for persistence and cannot enable uploads", async () => {
  const saved = {
    ...savedData(),
    profile: { ...savedData().profile, ageBand: undefined },
  };
  const live = savedData();
  const app = provider(saved);
  app.liveData = live;
  await app.settle();
  assert.equal(app.value.connection.eligible, false);
  assert.equal(app.uploads.length, 0);
  assert.equal(leagueSavePending(live, saved, drills, now), true);
  assert.equal(leagueScreenState({ ...app.value, localSavePending: true }), "saving");
  assert.equal(
    leagueScreenState({ ...app.value, localSavePending: true, localSaveError: true }),
    "saveError",
  );
  app.savedData = live;
  await app.settle();
  assert.equal(app.value.connection.eligible, true);
  assert.equal(app.uploads.length, 1);
  for (const ageBand of [undefined, "under13"] as const) {
    const restricted = { ...live, profile: { ...live.profile, ageBand } };
    const blocked = provider(restricted);
    await blocked.settle();
    assert.equal(blocked.uploads.length, 0);
    assert.equal(leagueSavePending(restricted, restricted, drills, now), false);
    assert.equal(
      leagueScreenState({ ...blocked.value, hasWeeklyPractice: true }),
      "profileUnavailable",
    );
  }
});

test("reference-only history changes and prior-week results never create a pending save", () => {
  const saved = savedData();
  assert.equal(
    leagueSavePending({ ...saved, history: [...saved.history] }, saved, drills, now),
    false,
  );
  const old = { ...completedTraining(), date: "2026-11-01T12:00:00Z" };
  assert.equal(
    leagueSavePending({ ...saved, history: [...saved.history, old] }, saved, drills, now),
    false,
  );
});

test("the actual final-drill handoff saves one catalog drill and submits its real result", async () => {
  const memory = new Map<string, string>();
  const data = { ...savedData(), history: [], active: completedSetDrill() };
  memory.set(APP_STORAGE_KEY, JSON.stringify(data));
  let app: ReturnType<typeof provider> | undefined;
  const store = createAppStoreCore(
    {
      getItem: async (key) => memory.get(key) ?? null,
      setItem: async (key, value) => {
        memory.set(key, value);
      },
      removeItem: async (key) => {
        memory.delete(key);
      },
    },
    {
      onPersistedTransition: (_before, after) => {
        if (app) app.savedData = after;
      },
    },
  );
  await store.load();
  app = provider(store.getPersistedData());
  await app.settle();
  assert.equal(
    screen(app, store),
    "syncing",
    "a saved full drill submits before session finish",
  );
  assert.equal(app.uploads.length, 1);
  const controls = practiceControls(store);
  controls.next();
  assert.deepEqual(controls.routes, ["Recap"]);
  assert.equal(store.getData().active, null);
  assert.equal(store.getData().history.length, 1);
  assert.equal(store.getData().history[0].drills?.[0].status, "done");
  app.liveData = store.getData();
  await store.settled();
  await app.settle();
  assert.equal(weeklyPractice(store.getPersistedData(), drills, now).drills, 1);
  const reloaded = createAppStoreCore({
    getItem: async (key) => memory.get(key) ?? null,
    setItem: async (key, value) => {
      memory.set(key, value);
    },
    removeItem: async (key) => {
      memory.delete(key);
    },
  });
  await reloaded.load();
  assert.equal(reloaded.getSnapshot().recovery, false);
  assert.equal(reloaded.getPersistedData().active, null);
  assert.equal(
    weeklyPractice(reloaded.getPersistedData(), drills, now).drills,
    1,
    "serialized completed history survives the real restore sanitizer",
  );
  assert.equal(app.uploads.length, 1);
  assert.equal(app.uploads[0].length, 1);
  assert.equal(screen(app, store), "syncing");
  controls.next();
  await store.settled();
  assert.equal(
    store.getData().history.length,
    1,
    "a stale repeated tap cannot add credit",
  );
});

test("the actual automatic next-drill handler submits full work while keeping remaining drills resumable", async () => {
  const memory = new Map([
    [
      APP_STORAGE_KEY,
      JSON.stringify({
        ...savedData(),
        history: [],
        active: completedSetDrill(["inside", "sole"]),
      }),
    ],
  ]);
  const store = createAppStoreCore({
    getItem: async (key) => memory.get(key) ?? null,
    setItem: async (key, value) => {
      memory.set(key, value);
    },
    removeItem: async (key) => {
      memory.delete(key);
    },
  });
  await store.load();
  const controls = practiceControls(store);
  controls.next();
  await store.settled();
  assert.deepEqual(controls.routes, []);
  assert.equal(store.getPersistedData().active?.index, 1);
  assert.equal(store.getPersistedData().active?.results?.[0].status, "done");
  assert.equal(store.getPersistedData().history.length, 0);
  const app = provider(store.getPersistedData());
  await app.settle();
  assert.equal(screen(app, store), "syncing");
  assert.equal(app.uploads.length, 1);
  assert.equal(app.uploads[0].length, 1);
  app.league = {
    ...unranked,
    status: "active",
    cohortId: "one-drill-cohort",
    participantCount: 1,
    personalRank: 1,
    personalXp: 10,
  };
  app.requests[0].resolve({ accepted: 1, weeklyXp: 10 });
  await app.settle();
  assert.equal(screen(app, store), "active");
  assert.equal(store.getPersistedData().history.length, 0);
  assert.equal(store.getPersistedData().active?.index, 1);
  assert.equal(store.getPersistedData().active?.phase, "setup");
  assert.deepEqual(store.getPersistedData().active?.ids, ["inside", "sole"]);
  assert.equal(app.uploads.length, 1);
  const resumed = createAppStoreCore({
    getItem: async (key) => memory.get(key) ?? null,
    setItem: async (key, value) => { memory.set(key, value); },
    removeItem: async (key) => { memory.delete(key); },
  });
  await resumed.load();
  assert.equal(resumed.getSnapshot().recovery, false);
  assert.equal(resumed.getData().active?.index, 1);
  assert.equal(resumed.getData().active?.phase, "setup");
  assert.equal(resumed.getData().active?.running, false);
  assert.equal(resumed.getData().active?.results?.length, 1);
  assert.equal(resumed.getData().active?.results?.[0].fullDrill, true);
  assert.equal(resumed.getData().history.length, 0);
});



test("finishing after skipped work credits only actual training and admits League XP", async () => {
  const memory = new Map([
    [
      APP_STORAGE_KEY,
      JSON.stringify({
        ...savedData(),
        history: [],
        active: completedSetDrill(["inside"], true),
      }),
    ],
  ]);
  const store = createAppStoreCore({
    getItem: async (key) => memory.get(key) ?? null,
    setItem: async (key, value) => {
      memory.set(key, value);
    },
    removeItem: async (key) => {
      memory.delete(key);
    },
  });
  await store.load();
  const controls = practiceControls(store);
  controls.next();
  await store.settled();
  assert.deepEqual(controls.routes, ["Recap"]);
  assert.equal(store.getPersistedData().history.length, 1);
  assert.equal(store.getPersistedData().history[0].drills?.[0].status, "done");
  const app = provider(store.getPersistedData());
  await app.settle();
  assert.equal(app.uploads.length, 1);
  assert.equal(screen(app, store), "syncing");
  app.league = {
    ...unranked,
    status: "active",
    cohortId: "earned-cohort",
    participantCount: 1,
    personalRank: 1,
    personalXp: 10,
  };
  app.requests[0].resolve({ accepted: 1, weeklyXp: 10 });
  await app.settle();
  assert.equal(screen(app, store), "active");
});
