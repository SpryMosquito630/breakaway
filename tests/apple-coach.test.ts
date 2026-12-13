import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AppleCoachRunner,
  AppleCoachError,
  type AppleCoachBridge,
} from "../src/coachAi/appleCoach";
import {
  appleCoachContext,
  appleCoachDrillReferences,
} from "../src/coachAi/appleCoachContext";
import { requestAppleCoach } from "../src/coachAi/appleCoachReply";
import { appleCoachNeedsSafetyReply } from "../src/coachAi/appleCoachSafety";
import { validateCoachReply } from "../src/coachAi/recommendations";
import { utf8Bytes } from "../src/coachAi/memory";
import { initialData, makeSession, type Drill } from "../src/domain/model";
import { localDateKey } from "../src/domain/planning";
import type { ChatTurn } from "../src/coachAi/conversation";

const now = new Date(2026, 11, 14, 12);
const catalog: Drill[] = ["first", "next", "last"].map((id) => ({
  id,
  name: `${id} touch`,
  skill: "Ball control",
  gear: [],
  space: "Small space",
  level: "New to training",
  cue: "Soft touch.",
  steps: ["Use a gentle touch on clear ground."],
  tip: "Stay balanced.",
}));
function fixture() {
  const data = initialData();
  data.planCustomized = true;
  data.plan = ["last", "next", "first"];
  data.profile.days = ["Mon"];
  return data;
}
function bridge(overrides: Partial<AppleCoachBridge> = {}): AppleCoachBridge {
  return {
    getAvailabilityAsync: async () => ({ status: "available" }),
    generateAsync: async () => ({ text: "Use a soft touch." }),
    cancel: async () => {},
    ...overrides,
  };
}
const input = { instructions: "{}", prompt: "What should I practice?" };
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("optional missing or throwing module is unavailable without crashing", async () => {
  assert.equal(
    (await new AppleCoachRunner(() => null).availability()).status,
    "unavailable",
  );
  assert.equal(
    (
      await new AppleCoachRunner(() => {
        throw Error("missing module");
      }).availability()
    ).status,
    "unavailable",
  );
});

test("every unavailable native state prevents generation", async () => {
  for (const status of ["unsupported", "disabled", "notReady", "unavailable"] as const) {
    let calls = 0;
    const runner = new AppleCoachRunner(() =>
      bridge({
        getAvailabilityAsync: async () => ({ status }),
        generateAsync: async () => {
          calls++;
          return { text: "wrong" };
        },
      }),
    );
    assert.equal((await runner.availability()).status, status);
    await assert.rejects(
      runner.run(input),
      (error) => error instanceof AppleCoachError && error.code === "unavailable",
    );
    assert.equal(calls, 0);
  }
});

test("local generation passes bounded input and returns concise text", async () => {
  let received: unknown;
  const runner = new AppleCoachRunner(() =>
    bridge({
      generateAsync: async (value) => {
        received = value;
        return { text: "  Use a soft touch.  " };
      },
    }),
  );
  assert.equal(await runner.run(input), "Use a soft touch.");
  assert.deepEqual(Object.keys(received as object).sort(), [
    "instructions",
    "prompt",
    "requestId",
  ]);
  assert.equal(runner.busy, false);
  await assert.rejects(
    runner.run({ ...input, prompt: "球".repeat(601) }),
    /questionTooLong/,
  );
});

test("empty, excessive and native errors never turn into a fabricated answer", async () => {
  for (const text of ["", "word ".repeat(121), "a".repeat(1401)]) {
    const runner = new AppleCoachRunner(() =>
      bridge({ generateAsync: async () => ({ text }) }),
    );
    await assert.rejects(runner.run(input), /invalidReply/);
  }
  const runner = new AppleCoachRunner(() =>
    bridge({
      generateAsync: async () => {
        throw Error("secret diagnostics");
      },
    }),
  );
  await assert.rejects(
    runner.run(input),
    (error) => error instanceof AppleCoachError && error.message === "failed",
  );
});

for (const lifecycle of ["new chat", "blur", "background", "unmount"]) {
  test(`${lifecycle} cancellation discards a late local result`, async () => {
    const pending = deferred<{ text: string }>();
    let cancelled = "";
    const runner = new AppleCoachRunner(() =>
      bridge({
        generateAsync: () => pending.promise,
        cancel: async (id) => {
          cancelled = id;
        },
      }),
    );
    const result = runner.run(input);
    await Promise.resolve();
    runner.cancel();
    await assert.rejects(result, /cancelled/);
    pending.resolve({ text: "stale answer" });
    assert.match(cancelled, /^apple-coach-/);
    assert.equal(runner.busy, false);
  });
}

test("replacement cannot accept or cancel the next request's answer", async () => {
  const old = deferred<{ text: string }>();
  let count = 0;
  const runner = new AppleCoachRunner(() =>
    bridge({
      generateAsync: async () => (++count === 1 ? old.promise : { text: "New answer" }),
    }),
  );
  const first = runner.run(input);
  await Promise.resolve();
  const second = runner.run({ ...input, prompt: "A new question" });
  await assert.rejects(first, /cancelled/);
  old.resolve({ text: "Old answer" });
  assert.equal(await second, "New answer");
});

test("cancelling during availability never dispatches generation", async () => {
  const availability = deferred<{ status: "available" }>();
  let calls = 0;
  const runner = new AppleCoachRunner(() =>
    bridge({
      getAvailabilityAsync: () => availability.promise,
      generateAsync: async () => {
        calls++;
        return { text: "wrong" };
      },
    }),
  );
  const result = runner.run(input);
  runner.cancel();
  availability.resolve({ status: "available" });
  await assert.rejects(result, /cancelled/);
  assert.equal(calls, 0);
});

test("context preserves actual plan order, next active slot and self-reported needs", () => {
  const data = fixture();
  data.active = makeSession(
    ["last", "next", "first"],
    data.profile.minutes,
    now.getTime(),
  );
  data.active.index = 1;
  data.active.results = [
    { id: "last", version: 1, difficulty: 1, status: "done", seconds: 30 },
  ];
  data.onboardingAnswers = {
    helpAreas: ["weaker-foot"],
    priority: "weaker-foot",
    obstacles: ["avoid-weaker-foot"],
    name: "PRIVATE NAME",
    heightCm: 177,
    weightKg: 66,
    clubName: "PRIVATE CLUB",
  };
  const encoded = appleCoachContext(data, catalog, [], 1, "en", now);
  const context = JSON.parse(encoded.instructions);
  assert.deepEqual(
    context.today.orderedDrills.map((row: { id: string }) => row.id),
    ["last", "next", "first"],
  );
  assert.equal(context.today.nextDrillId, "next");
  assert.equal(context.drills[0].id, "next");
  assert.equal(context.today.orderedDrills[0].status, "done");
  assert.equal(context.priority, "Using my weaker foot");
  for (const privateKey of [
    "PRIVATE",
    "heightCm",
    "weightKg",
    "ageBand",
    "benchmarks",
    "history",
  ])
    assert.equal(encoded.instructions.includes(privateKey), false);
});

test("rest, saved completed status and today's equipment are actual facts", () => {
  const data = fixture();
  data.profile.days = [];
  let context = JSON.parse(
    appleCoachContext(data, catalog, [], 1, "en", now).instructions,
  );
  assert.equal(context.today.scheduledTraining, false);
  assert.equal(context.today.orderedDrills.length, 0);
  assert.equal(context.today.nextDrillId, undefined);
  data.dailyReadiness = {
    date: localDateKey(now),
    energy: "Low",
    space: "Small space",
    gear: [],
  };
  data.profile.gear = ["wall"];
  const withWall = { ...catalog[0], id: "wall", gear: ["wall"] };
  context = JSON.parse(
    appleCoachContext(data, [...catalog, withWall], [], 1, "en", now).instructions,
  );
  assert.deepEqual(context.gear, []);
  assert.equal(
    context.drills.some((row: { id: string }) => row.id === "wall"),
    false,
  );
  data.history = [
    {
      id: "session",
      date: now.toISOString(),
      seconds: 30,
      done: 1,
      skipped: 0,
      total: 1,
      completed: true,
      drills: [{ id: "last", status: "done", seconds: 30, version: 1, difficulty: 1 }],
    },
  ];
  context = JSON.parse(appleCoachContext(data, catalog, [], 1, "en", now).instructions);
  assert.equal(context.today.session, "saved");
  assert.equal(context.today.orderedDrills[0].status, "done");
  assert.equal(context.today.nextDrillId, undefined);
});

test("context omits whole oversized drills, bounds local-only conversation and references", () => {
  const data = fixture();
  const large = catalog.map((drill) => ({ ...drill, steps: ["球".repeat(2000)] }));
  const turn = (id: number, source: "apple" | "offline" | "openai"): ChatTurn => ({
    id,
    question: `Q${id}`,
    status: "complete",
    answer: { source, reply: `A${id}`, drillIds: [] },
  });
  const turns = [
    turn(1, "apple"),
    turn(2, "openai"),
    turn(3, "offline"),
    turn(4, "apple"),
    turn(5, "apple"),
    turn(6, "apple"),
  ];
  const encoded = appleCoachContext(data, large, turns, 6, "es", now);
  const context = JSON.parse(encoded.instructions);
  assert.ok(utf8Bytes(encoded.instructions) <= 3600);
  assert.equal(context.drills.length, 0);
  assert.deepEqual(
    context.recentConversation.map((row: { question: string }) => row.question),
    ["Q4", "Q5"],
  );
  assert.deepEqual(
    appleCoachDrillReferences("Try made-up Power Drills", ["first"], catalog, "en"),
    [],
  );
  assert.deepEqual(
    appleCoachDrillReferences("Try first touch", ["first"], catalog, "en"),
    ["first"],
  );
});

test("medical, broken bone, nutrition and Spanish injury questions never call native generation", async () => {
  let calls = 0;
  const runner = new AppleCoachRunner(() =>
    bridge({
      generateAsync: async () => {
        calls++;
        return { text: "wrong" };
      },
    }),
  );
  for (const question of [
    "My knee is painful and swollen. What drill fixes it?",
    "I broke my ankle; can I play?",
    "Quiero bajar de peso",
    "Me duele la rodilla",
    "Give me a calorie diet",
  ]) {
    assert.equal(appleCoachNeedsSafetyReply(question), true);
    const answer = await requestAppleCoach({
      runner,
      data: fixture(),
      catalog,
      turns: [],
      id: 1,
      question,
      locale: "en",
    });
    assert.equal(answer.source, "offline");
    assert.deepEqual(answer.drillIds, []);
    assert.match(answer.reply, /healthcare professional/);
  }
  assert.equal(calls, 0);
});

test("injury follow-up stays authored and native safety rejection cannot masquerade as Apple AI", async () => {
  const options = { data: fixture(), catalog, id: 2, locale: "es" as const };
  const turns: ChatTurn[] = [
    {
      id: 1,
      question: "My ankle is injured",
      status: "complete",
      answer: { source: "offline", reply: "Stop", drillIds: [] },
    },
  ];
  const runner = new AppleCoachRunner(() =>
    bridge({
      generateAsync: async () => {
        throw { code: "ERR_APPLE_COACH_SAFETY" };
      },
    }),
  );
  const followup = await requestAppleCoach({
    ...options,
    runner,
    turns,
    question: "Can I do it anyway?",
  });
  assert.equal(followup.source, "offline");
  assert.match(followup.reply, /profesional sanitario/);
  const native = await requestAppleCoach({
    ...options,
    runner,
    turns: [],
    question: "Practice today?",
  });
  assert.equal(native.source, "offline");
});

test("remote response validation rejects forged Apple source and native adapter is optional", () => {
  assert.throws(() =>
    validateCoachReply(
      { source: "apple", reply: "Cloud claiming local", drillIds: [] },
      [],
      "openai",
    ),
  );
  const adapter = readFileSync("src/coachAi/appleCoachNative.ts", "utf8");
  assert.match(adapter, /requireOptionalNativeModule/);
  assert.match(adapter, /Platform\.OS !== "ios"/);
});

test("rest and completed-session replies cannot create exercise cards even if they name a real drill", async () => {
  const runner = new AppleCoachRunner(() =>
    bridge({
      generateAsync: async () => ({ text: "Rest today. Do not do first touch." }),
    }),
  );
  const data = fixture();
  data.profile.days = [];
  const result = await requestAppleCoach({
    runner,
    data,
    catalog,
    turns: [],
    id: 1,
    question: "What should I do today?",
    locale: "en",
  });
  assert.equal(result.source, "apple");
  assert.deepEqual(result.drillIds, []);
  assert.deepEqual(
    appleCoachDrillReferences("Avoid first touch today.", ["first"], catalog, "en"),
    [],
  );
});

test("normal Coach chat uses online replies and does not select a local replacement", () => {
  const screen = readFileSync("src/screens/Coach.tsx", "utf8");
  assert.doesNotMatch(
    screen,
    /offlineCoach|requestAppleCoach|createAppleCoachRunner|AppleCoachSelection/,
  );
  assert.match(screen, /onChangeText=\{editMessage\}/);
  assert.match(screen, /await checkConnection\(\)/);
});
