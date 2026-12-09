import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { decodeArchive, encodeArchive, type ArchiveClip } from "../src/replays/archive";
import {
  createReplayRepository,
  type ReplayDriver,
  type SavedReplay,
} from "../src/replays/repository";
import {
  exportReplayArchive,
  importReplayArchive,
  type ArchiveAdapter,
} from "../src/replays/archiveService";
const digest = async (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
function clip(id = "replay-archive"): ArchiveClip {
  const video = new Uint8Array([
    0, 0, 0, 20, 102, 116, 121, 112, 105, 115, 111, 109, 0, 0, 0, 0, 97, 98, 99, 100,
  ]);
  return {
    video,
    record: {
      version: 2,
      id,
      title: "Left foot ✓",
      tags: ["Shooting"],
      createdAt: "2026-11-17T12:00:00Z",
      bytes: video.length,
      analysis: {
        width: 320,
        height: 240,
        duration: 2,
        frames: [{ time: 0, x: null, y: null, trackId: null, confidence: null }],
      },
      report: {
        version: 1,
        pose: null,
        technique: null,
        measurement: { distance: "5", start: 0.2, end: 0.6 },
        kickingFoot: "left",
        showPose: true,
        showLabels: false,
      },
    },
  };
}
function fixture() {
  const rows = new Map<string, { record: SavedReplay; video: Uint8Array }>();
  let fail = false,
    commits = 0;
  let beforeCommit: (() => Promise<void>) | null = null;
  const driver: ReplayDriver = {
    async list() {
      return [...rows.values()].map((r) => r.record);
    },
    async size(input) {
      return input.file!.size;
    },
    async put(record, input) {
      rows.set(record.id, {
        record,
        video: new Uint8Array(await input.file!.arrayBuffer()),
      });
    },
    async update(record) {
      rows.get(record.id)!.record = record;
    },
    async open(id) {
      return id;
    },
    release() {},
    async remove(id) {
      rows.delete(id);
    },
    async clear() {
      rows.clear();
    },
    async importBatch(clips, signal) {
      const staged = new Map(rows);
      for (const { record, input } of clips) {
        staged.set(record.id, {
          record,
          video: new Uint8Array(await input.file!.arrayBuffer()),
        });
        if (fail) throw Error("disk full");
        if (signal?.aborted) throw Error("canceled");
      }
      await beforeCommit?.();
      rows.clear();
      for (const [id, value] of staged) rows.set(id, value);
      commits++;
    },
  };
  const repo = createReplayRepository(driver);
  const released: string[] = [];
  repo.release = (uri) => {
    released.push(uri);
  };
  const adapter: ArchiveAdapter = {
    digest,
    async read(uri) {
      return rows.get(uri)!.video;
    },
    async share() {
      return "download";
    },
    async inputs(clips, action) {
      return action(
        clips.map(({ record, video }) => ({
          record,
          input: { uri: "", file: new Blob([new Uint8Array(video).buffer]) },
        })),
      );
    },
  };
  return {
    rows,
    repo,
    adapter,
    released,
    pauseCommit(fn: () => Promise<void>) {
      beforeCommit = fn;
    },
    fail() {
      fail = true;
    },
    get commits() {
      return commits;
    },
  };
}
test("portable binary archive round-trips exact video bytes and full report/manual metadata", async () => {
  const original = [clip(), clip("replay-second")];
  const bytes = await encodeArchive(original, digest);
  assert.deepEqual(await decodeArchive(bytes, digest), original);
  assert.ok(bytes.includes(255) === false);
  assert.equal(
    await digest((await decodeArchive(bytes, digest))[0].video),
    await digest(original[0].video),
  );
});
test("damaged/truncated/trailing bytes, malformed lengths, report JSON and forged reports are rejected before import", async () => {
  const bytes = await encodeArchive([clip()], digest);
  const corrupt = bytes.slice();
  corrupt[corrupt.length - 1] ^= 1;
  await assert.rejects(decodeArchive(corrupt, digest), /verification failed/);
  await assert.rejects(decodeArchive(bytes.slice(0, -1), digest), /truncated/);
  await assert.rejects(decodeArchive(new Uint8Array([...bytes, 0]), digest), /trailing/);
  const length = bytes.slice();
  new DataView(length.buffer).setUint32(20, 0xffffffff); // corrupt manifest prefix/length
  await assert.rejects(decodeArchive(length, digest));
  await assert.rejects(
    decodeArchive(new TextEncoder().encode('{"scope":"report-provenance-only"}'), digest),
    /Report JSON/,
  );
  const forged = clip();
  forged.record.report!.measurement.end = 99;
  await assert.rejects(encodeArchive([forged], digest), /invalid/);
  const text = new TextDecoder().decode(bytes); // change valid JSON inside binary manifest without altering the video
  const tamper = new TextEncoder().encode(text.replace('"end":0.6', '"end":9.6'));
  await assert.rejects(decodeArchive(tamper, digest), /invalid replay report/);
});
test("duplicate IDs, invalid size, report and archive cancellation never reach storage", async () => {
  const f = fixture();
  const a = clip();
  await assert.rejects(encodeArchive([a, a], digest), /unique/);
  const bad = clip();
  bad.record.bytes++;
  await assert.rejects(encodeArchive([bad], digest), /invalid/);
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(
    decodeArchive(await encodeArchive([a], digest), digest, abort.signal),
    /canceled/,
  );
  await assert.rejects(
    importReplayArchive(f.repo, [a], f.adapter, abort.signal),
    /canceled/,
  );
  assert.equal(f.commits, 0);
});
test("failed staging and ID conflicts leave original bytes and reports untouched", async () => {
  const f = fixture(),
    old = clip("replay-original");
  f.rows.set(old.record.id, old);
  const before = structuredClone([...f.rows]);
  f.fail();
  await assert.rejects(importReplayArchive(f.repo, [clip()], f.adapter), /disk full/);
  assert.deepEqual([...f.rows], before);
  assert.equal(f.commits, 0);
  await assert.rejects(importReplayArchive(f.repo, [old], f.adapter), /already saved/);
  assert.deepEqual([...f.rows], before);
});
test("quota failure never evicts existing clips, including leased clips", async () => {
  const f = fixture();
  for (let i = 0; i < 20; i++) {
    const c = clip(`replay-${i}`);
    f.rows.set(c.record.id, c);
  }
  const before = structuredClone([...f.rows]);
  const release = f.repo.retain("replay-0");
  await assert.rejects(
    importReplayArchive(f.repo, [clip()], f.adapter),
    /not enough replay storage/,
  );
  assert.deepEqual([...f.rows], before);
  release();
  assert.equal(f.commits, 0);
});
test("successful multi-clip import preserves reports and reopens exact bytes", async () => {
  const f = fixture(),
    clips = [clip(), clip("replay-another")];
  const restored = await decodeArchive(await encodeArchive(clips, digest), digest);
  await importReplayArchive(f.repo, restored, f.adapter);
  assert.equal(f.commits, 1);
  assert.equal((await f.repo.list()).length, 2);
  for (const c of clips) assert.deepEqual(f.rows.get(await f.repo.open(c.record.id)), c);
});
test("archive export keeps every lease until share handoff, releases URLs on failure/cancel", async () => {
  const f = fixture();
  for (const c of [clip(), clip("replay-second")]) f.rows.set(c.record.id, c);
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => (finish = resolve));
  let shared = false;
  f.adapter.share = async (bytes) => {
    assert.equal((await decodeArchive(bytes, digest)).length, 2);
    shared = true;
    await gate;
    return "download";
  };
  const job = exportReplayArchive(f.repo, [...f.rows.keys()], f.adapter);
  while (!shared) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.released.length, 0);
  finish();
  assert.equal(await job, "download");
  assert.equal(f.released.length, 2);
  const abort = new AbortController();
  f.adapter.read = async () => {
    abort.abort();
    return clip().video;
  };
  f.adapter.share = async () => {
    throw Error("late share");
  };
  await assert.rejects(
    exportReplayArchive(f.repo, [...f.rows.keys()], f.adapter, abort.signal),
    /canceled/,
  );
  assert.equal(f.released.length, 4);
});

test("clear fences queued imports and removes a batch committed before clear resolves", async () => {
  const f = fixture();
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => (finish = resolve));
  const pendingList = f.repo.list();
  const job = f.repo.importBatch([
    {
      record: clip().record,
      input: { uri: "", file: new Blob([new Uint8Array(clip().video).buffer]) },
    },
  ]);
  const clear = f.repo.clear();
  await pendingList;
  await assert.rejects(job, /canceled/);
  await clear;
  assert.equal((await f.repo.list()).length, 0);
});

test("archive allowlists full schema fields and drops unrelated nested storage data", async () => {
  const c = clip();
  (c.record as any).providerKey = "never export";
  (c.record.analysis.frames[0] as any).secret = "never export";
  (c.record.report!.measurement as any).email = "never export";
  const bytes = await encodeArchive([c], digest);
  assert.equal(new TextDecoder().decode(bytes).includes("never export"), false);
  const restored = (await decodeArchive(bytes, digest))[0].record;
  assert.equal(restored.report!.measurement.end, 0.6);
  assert.deepEqual(restored.tags, ["Shooting"]);
});

test("clear during an in-flight atomic commit finishes with an empty library and no resurrection", async () => {
  const f = fixture();
  let enter!: () => void, finish!: () => void;
  const entered = new Promise<void>((resolve) => (enter = resolve)),
    gate = new Promise<void>((resolve) => (finish = resolve));
  f.pauseCommit(async () => {
    enter();
    await gate;
  });
  const imported = importReplayArchive(f.repo, [clip()], f.adapter);
  await entered;
  const cleared = f.repo.clear();
  finish();
  await imported;
  await cleared;
  assert.equal((await f.repo.list()).length, 0);
  assert.equal(f.rows.size, 0);
});
test("archives preserve selected-player ownership and body-region feedback, rejecting another video source", async () => {
  const c = clip();
  const sha256 = await digest(c.video);
  const targetSelection = {
    version: 1 as const,
    sourceSha256: sha256,
    timestampSeconds: 0,
    point: { x: 0.5, y: 0.5 },
  };
  const targetAssociation = {
    version: 1 as const,
    method: "conservative_geometry" as const,
    selectionHash: "a".repeat(64),
    limitations: "Fixture only",
    frames: [
      {
        timestampSeconds: 0,
        status: "tracked" as const,
        confidence: 0.8,
        box: { x: 0.2, y: 0.1, width: 0.5, height: 0.8 },
      },
    ],
  };
  c.record.report!.pose = {
    durationSeconds: 2,
    width: 320,
    height: 240,
    sampleFps: 1,
    fullBodyVisible: false,
    visibleFrameFraction: 0,
    limitations: "Fixture only",
    frames: [{ timestampSeconds: 0, joints: Array(33).fill(null) }],
    targetSelection,
    targetAssociation,
  };
  c.record.report!.technique = {
    source: "gemini",
    subjective: true,
    label: "AI coaching estimate",
    score: 70,
    confidence: "medium",
    shotStyle: "Fixture",
    summary: "Fixture only",
    limitations: "Fixture only",
    durationSeconds: 2,
    sampledFrames: 1,
    categories: ["body_control", "striking_action", "follow_through"].map((id) => ({
      id: id as any,
      score: 70,
      reason: "Fixture only",
      timestampSeconds: 0,
    })),
    improvement: null,
    targetSelection,
    targetAssociation,
    target: { sourceSha256: sha256, selectionHash: targetAssociation.selectionHash },
    targetConfirmed: true,
    bodyRegions: ["head", "torso", "hips", "legs", "feet"].map((region) => ({
      region: region as any,
      observation: "Fixture only",
      timestampSeconds: 0,
    })),
    pose: c.record.report!.pose,
  };
  const restored = (await decodeArchive(await encodeArchive([c], digest), digest))[0];
  assert.deepEqual(restored, c);
  const other = clip();
  other.record.report!.pose = {
    ...c.record.report!.pose,
    targetSelection: { ...targetSelection, sourceSha256: "f".repeat(64) },
  };
  await assert.rejects(encodeArchive([other], digest), /belongs to a different video/);
});
