import test from "node:test";
import assert from "node:assert/strict";
import {
  createReplayRepository,
  ReplayDriver,
  SavedReplay,
  MAX_BYTES,
  validSavedReplay,
} from "../src/replays/repository";
import { ReplayAnalysis, trailAt } from "../src/domain/replay";
const analysis: ReplayAnalysis = {
  width: 320,
  height: 240,
  duration: 2,
  frames: [
    { time: 0, x: 0.2, y: 0.4, trackId: 0, confidence: 0.8 },
    { time: 1, x: null, y: null, trackId: null, confidence: null },
  ],
};
function fake() {
  const rows = new Map<string, SavedReplay>();
  let bytes = 100;
  let fail = false;
  let writes = 0;
  const driver: ReplayDriver = {
    async list() {
      return [...rows.values()];
    },
    async size() {
      return bytes;
    },
    async put(r) {
      rows.set(r.id, r);
      writes++;
      if (fail) throw Error("disk full");
    },
    async update(r) {
      if (fail) throw Error("disk full");
      rows.set(r.id, r);
    },
    async open(id) {
      if (!rows.has(id)) throw Error("missing");
      return `local:${id}`;
    },
    release() {},
    async remove(id) {
      rows.delete(id);
    },
    async clear() {
      rows.clear();
    },
  };
  return {
    rows,
    driver,
    repo: createReplayRepository(driver),
    setBytes(n: number) {
      bytes = n;
    },
    fail() {
      fail = true;
    },
    get writes() {
      return writes;
    },
  };
}
const input = { uri: "file:///temporary.mp4" };
test("partial retention cleanup keeps the durable new replay", async () => {
  const f = fake();
  f.setBytes(10 * 1024 * 1024);
  for (let i = 0; i < 19; i++) await f.repo.save(`replay-${i}`, input, analysis);
  f.setBytes(50 * 1024 * 1024);
  const remove = f.driver.remove;
  let deletes = 0;
  f.driver.remove = async (id) => {
    if (++deletes === 2) throw new Error("storage temporarily unavailable");
    await remove(id);
  };
  const saved = await f.repo.save("replay-replacement", input, analysis);
  assert.equal(saved.id, "replay-replacement");
  assert.equal(f.rows.has("replay-0"), false);
  assert.equal(await f.repo.open(saved.id), "local:replay-replacement");
});
test("saved metadata validates and preserves measured tracking gaps", async () => {
  const f = fake();
  const record = await f.repo.save("replay-a", input, analysis);
  assert.equal(validSavedReplay(record), true);
  assert.equal(record.title, "Practice replay");
  assert.deepEqual(trailAt((await f.repo.list())[0].analysis, 1), []);
  assert.equal(validSavedReplay({ ...record, id: "../../private" }), false);
  assert.equal(
    validSavedReplay({
      ...record,
      analysis: { ...analysis, frames: [{ ...analysis.frames[0], x: 20 }] },
    }),
    false,
  );
  assert.equal(await f.repo.open(record.id), "local:replay-a");
});
test("concurrent repeated save is idempotent; deletion removes playable entry", async () => {
  const f = fake();
  await Promise.all([
    f.repo.save("replay-a", input, analysis),
    f.repo.save("replay-a", input, analysis),
  ]);
  assert.equal(f.writes, 1);
  await f.repo.remove("replay-a");
  assert.equal((await f.repo.list()).length, 0);
  await assert.rejects(f.repo.open("replay-a"));
});
test("successful saves retain latest 20 and prune oldest within byte cap", async () => {
  const f = fake();
  for (let i = 0; i < 21; i++) await f.repo.save(`replay-${i}`, input, analysis);
  assert.equal(f.rows.size, 20);
  assert.equal(f.rows.has("replay-0"), false);
  const b = fake();
  b.setBytes(MAX_BYTES / 4);
  for (let i = 0; i < 5; i++) await b.repo.save(`replay-${i}`, input, analysis);
  assert.equal(b.rows.size, 3); // Metadata is included in the storage budget.
});
test("bad metadata, oversized media, and disk-full writes fail without orphan records", async () => {
  const f = fake();
  f.setBytes(51 * 1024 * 1024);
  await assert.rejects(f.repo.save("replay-a", input, analysis));
  assert.equal(f.rows.size, 0);
  f.setBytes(10);
  f.fail();
  await assert.rejects(f.repo.save("replay-a", input, analysis), /disk full/);
  assert.equal(f.rows.size, 0);
  f.rows.set("bad", {} as SavedReplay);
  await assert.rejects(f.repo.list(), /Clear saved replays/);
  await f.repo.clear();
  assert.deepEqual(await f.repo.list(), []);
});
test("reset fences in-flight and queued copies, removing partial media", async () => {
  const f = fake();
  let copied!: () => void;
  let release!: () => void;
  const began = new Promise<void>((r) => (copied = r));
  const gate = new Promise<void>((r) => (release = r));
  const original = f.driver.put;
  f.driver.put = async (r, i) => {
    await original(r, i);
    copied();
    await gate;
  };
  const saving = f.repo.save("replay-a", input, analysis);
  await began;
  const queued = f.repo.save("replay-b", input, analysis);
  const reset = f.repo.clear();
  release();
  await assert.rejects(saving, /canceled/);
  await assert.rejects(queued, /canceled/);
  await reset;
  assert.deepEqual(await f.repo.list(), []);
});
test("unmount cancellation cleans completed copy and keeps existing replays", async () => {
  const f = fake();
  await f.repo.save("replay-existing", input, analysis);
  const controller = new AbortController();
  const original = f.driver.put;
  f.driver.put = async (r, i) => {
    await original(r, i);
    controller.abort();
  };
  await assert.rejects(
    f.repo.save("replay-new", input, analysis, controller.signal),
    /canceled/,
  );
  assert.deepEqual(
    (await f.repo.list()).map((r) => r.id),
    ["replay-existing"],
  );
});

test("damaged replay metadata offers replay-only recovery and permits saving again", async () => {
  const f = fake();
  await f.repo.save("replay-valid", input, analysis);
  f.rows.set("replay-damaged", { version: 99 } as unknown as SavedReplay);
  await assert.rejects(f.repo.list(), (error) => {
    assert.match((error as Error).message, /Clear saved replays/);
    assert.match((error as Error).message, /training history and preferences will stay/);
    assert.doesNotMatch((error as Error).message, /Reset all data/);
    return true;
  });
  // Listing corrupt data never silently discards a personal video.
  assert.equal(f.rows.size, 2);
  await f.repo.clear();
  assert.deepEqual(await f.repo.list(), []);
  await f.repo.save("replay-after-recovery", input, analysis);
  assert.equal(await f.repo.open("replay-after-recovery"), "local:replay-after-recovery");
});

const manualReport = {
  version: 1 as const,
  pose: null,
  technique: null,
  measurement: { distance: "7.5", start: 0.2, end: 0.7 },
  kickingFoot: "left" as const,
  showPose: true,
  showLabels: false,
};
test("durable manual marks restore exactly, updates are serialized and idempotent", async () => {
  const f = fake();
  const original = await f.repo.save("replay-report", input, analysis);
  await Promise.all([
    f.repo.update(original.id, manualReport),
    f.repo.update(original.id, {
      ...manualReport,
      measurement: { ...manualReport.measurement, end: 1 },
    }),
  ]);
  const reopened = await createReplayRepository(f.driver).list();
  assert.equal(reopened[0].version, 2);
  assert.equal(reopened[0].createdAt, original.createdAt);
  assert.equal(reopened[0].report?.measurement.end, 1);
  assert.equal(reopened[0].report?.measurement.distance, "7.5");
  assert.equal(f.writes, 1); // Report edits never copy the video again.
  const before = reopened[0].updatedAt;
  await f.repo.update(original.id, reopened[0].report!);
  assert.equal((await f.repo.list())[0].updatedAt, before);
});
test("failed report updates preserve prior report and original playable video", async () => {
  const f = fake();
  await f.repo.save("replay-report", input, analysis);
  await f.repo.update("replay-report", manualReport);
  f.fail();
  await assert.rejects(
    f.repo.update("replay-report", { ...manualReport, kickingFoot: "right" }),
    /disk full/,
  );
  assert.equal((await f.repo.list())[0].report?.kickingFoot, "left");
  assert.equal(await f.repo.open("replay-report"), "local:replay-report");
});
test("failed new saves never evict older videos; open leases skip eviction", async () => {
  const f = fake();
  for (let i = 0; i < 20; i++) await f.repo.save(`replay-${i}`, input, analysis);
  const unpin = f.repo.retain("replay-0");
  await f.repo.save("replay-new", input, analysis);
  assert.equal(f.rows.has("replay-0"), true);
  assert.equal(f.rows.has("replay-1"), false);
  unpin();
  f.fail();
  await assert.rejects(f.repo.save("replay-failed", input, analysis), /disk full/);
  assert.equal(f.rows.size, 20);
  assert.equal(f.rows.has("replay-0"), true);
});
test("bad optional reports degrade to legacy video; out-of-clip manual marks rejected", async () => {
  const f = fake();
  await f.repo.save("replay-report", input, analysis);
  await assert.rejects(
    f.repo.update("replay-report", {
      ...manualReport,
      measurement: { ...manualReport.measurement, start: 8 },
    }),
    /cannot be saved/,
  );
  const record = (await f.repo.list())[0];
  f.rows.set(record.id, {
    ...record,
    version: 2,
    report: { ...manualReport, pose: {} },
  } as SavedReplay);
  assert.equal((await f.repo.list())[0].report, undefined);
  assert.equal(await f.repo.open(record.id), "local:replay-report");
  assert.equal(f.rows.size, 1); // Damaged metadata never deletes the video.
});

test("pose and subjective technique persist across repository reopen without recomputation", async () => {
  const f = fake();
  await f.repo.save("replay-findings", input, analysis);
  const pose = {
    width: 320,
    height: 240,
    durationSeconds: 2,
    sampleFps: 1,
    fullBodyVisible: true,
    visibleFrameFraction: 1,
    limitations: "Synthetic test landmarks",
    frames: [
      {
        timestampSeconds: 0,
        joints: Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 })),
      },
    ],
  };
  const technique = {
    source: "gemini" as const,
    subjective: true as const,
    label: "AI coaching estimate" as const,
    score: 70,
    confidence: "medium" as const,
    shotStyle: "Instep",
    summary: "Test review",
    limitations: "One view",
    durationSeconds: 2,
    sampledFrames: 2,
    categories: (["body_control", "striking_action", "follow_through"] as const).map(
      (id) => ({
        id,
        score: 70,
        reason: "Visible in this test clip",
        timestampSeconds: 0.5,
      }),
    ),
    improvement: { text: "Plant beside the ball", timestampSeconds: 0.5 },
  };
  await f.repo.update("replay-findings", { ...manualReport, pose, technique });
  const restored = (await createReplayRepository(f.driver).list())[0];
  assert.deepEqual(restored.report?.pose, pose);
  assert.deepEqual(restored.report?.technique, technique);
  await assert.rejects(
    f.repo.update(restored.id, { ...manualReport, pose: { ...pose, width: 500 } }),
    /cannot be saved/,
  );
  await assert.rejects(
    f.repo.update(restored.id, {
      ...manualReport,
      technique: { ...technique, score: 71 },
    }),
    /cannot be saved/,
  );
});

test("library details survive reopening and concurrent report writes without copying video", async () => {
  const f = fake();
  await f.repo.save("replay-library", input, analysis);
  await Promise.all([
    f.repo.edit("replay-library", {
      title: "  Left foot practice  ",
      tags: ["Shooting", "Left foot"],
    }),
    f.repo.update("replay-library", manualReport),
  ]);
  const restored = (await createReplayRepository(f.driver).list())[0];
  assert.equal(restored.title, "Left foot practice");
  assert.deepEqual(restored.tags, ["Shooting", "Left foot"]);
  assert.deepEqual(restored.report, manualReport);
  assert.equal(f.writes, 1);
  await f.repo.edit(restored.id, { title: "Follow-up", tags: [] });
  assert.deepEqual((await f.repo.list())[0].report, manualReport);
});
test("invalid and failed metadata edits preserve original playable report", async () => {
  const f = fake();
  await f.repo.save("replay-library", input, analysis);
  await f.repo.update("replay-library", manualReport);
  for (const metadata of [
    { title: " ", tags: [] },
    { title: "A".repeat(81), tags: [] },
    { title: "Valid", tags: ["Shot", "shot"] },
    { title: "Valid", tags: ["A".repeat(25)] },
    { title: "Valid", tags: Array.from({ length: 9 }, (_, i) => String(i)) },
  ])
    await assert.rejects(f.repo.edit("replay-library", metadata), /title/);
  f.fail();
  await assert.rejects(
    f.repo.edit("replay-library", { title: "New title", tags: [] }),
    /disk full/,
  );
  const record = (await f.repo.list())[0];
  assert.equal(record.title, "Practice replay");
  assert.deepEqual(record.report, manualReport);
  assert.equal(await f.repo.open(record.id), "local:replay-library");
});
test("private clip takeaways persist without changing video or report and reject oversized notes", async () => {
  const f = fake();
  await f.repo.save("replay-takeaway", input, analysis);
  await f.repo.update("replay-takeaway", manualReport);
  const saved = await f.repo.edit("replay-takeaway", {
    takeaway: "  Open my hips before receiving.  ",
  });
  assert.equal(saved.takeaway, "Open my hips before receiving.");
  assert.equal(saved.title, "Practice replay");
  assert.deepEqual(saved.report, manualReport);
  assert.equal(
    (await createReplayRepository(f.driver).list())[0].takeaway,
    saved.takeaway,
  );
  await assert.rejects(f.repo.edit(saved.id, { takeaway: "x".repeat(501) }));
  assert.equal((await f.repo.list())[0].takeaway, saved.takeaway);
  assert.equal(f.writes, 1);
  f.fail();
  await assert.rejects(f.repo.edit(saved.id, { takeaway: "Changed" }), /disk full/);
  assert.equal((await f.repo.list())[0].takeaway, saved.takeaway);
});
test("clear fences queued library edits and cannot resurrect deleted entries", async () => {
  const f = fake();
  await f.repo.save("replay-library", input, analysis);
  const edit = f.repo.edit("replay-library", { title: "New title", tags: [] });
  const clear = f.repo.clear();
  await assert.rejects(edit, /canceled/);
  await clear;
  await assert.rejects(
    f.repo.edit("replay-library", { title: "New title", tags: [] }),
    /no longer/,
  );
  assert.deepEqual(await f.repo.list(), []);
});

test("in-flight export lease keeps the oldest original through retention until sharing settles", async () => {
  const { exportSavedReplay } = await import("../src/replays/export");
  const f = fake();
  for (let i = 0; i < 20; i++) await f.repo.save(`replay-export-${i}`, input, analysis);
  let opened!: () => void, finish!: () => void;
  const began = new Promise<void>((resolve) => (opened = resolve)),
    gate = new Promise<void>((resolve) => (finish = resolve));
  const exporting = exportSavedReplay(
    f.repo,
    "replay-export-0",
    "video",
    async () => {
      opened();
      await gate;
      return "share-sheet-closed";
    },
    new AbortController().signal,
  );
  await began;
  await f.repo.save("replay-export-new", input, analysis);
  assert.equal(f.rows.has("replay-export-0"), true);
  assert.equal(f.rows.has("replay-export-1"), false);
  finish();
  await exporting;
  await f.repo.save("replay-export-next", input, analysis);
  assert.equal(f.rows.has("replay-export-0"), false);
});
