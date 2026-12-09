import test from "node:test";
import assert from "node:assert/strict";
import { exportSavedReplay } from "../src/replays/export";
import {
  replayContainer,
  replayExportName,
  replayReportArtifact,
} from "../src/replays/exportArtifact";
import type { SavedReplay } from "../src/replays/repository";
const record: SavedReplay = {
  version: 2,
  id: "replay-export",
  createdAt: "2026-11-16T12:00:00.000Z",
  title: "Footwork",
  tags: ["Left foot"],
  bytes: 100,
  analysis: {
    width: 320,
    height: 240,
    duration: 2,
    detector: "manual-review",
    frames: [{ time: 0, x: null, y: null, trackId: null, confidence: null }],
  },
  report: {
    version: 1,
    pose: null,
    technique: null,
    measurement: { distance: "5", start: 0.2, end: 0.5 },
    kickingFoot: "left",
    showPose: true,
    showLabels: false,
  },
};
function repository() {
  const events: string[] = [];
  return {
    events,
    api: {
      retain(id: string) {
        events.push("retain:" + id);
        return () => {
          events.push("unlease:" + id);
        };
      },
      async list() {
        events.push("list");
        return [record];
      },
      async open(id: string) {
        events.push("open:" + id);
        return "blob:original";
      },
      release(uri: string) {
        events.push("release:" + uri);
      },
    },
  };
}
test("video/report export keeps lease and opened URI through adapter completion", async () => {
  for (const kind of ["video", "report"] as const) {
    const f = repository();
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => (finish = resolve));
    const job = exportSavedReplay(
      f.api,
      record.id,
      kind,
      async (value, uri, actualKind) => {
        assert.equal(value, record);
        assert.equal(uri, "blob:original");
        assert.equal(actualKind, kind);
        assert.ok(!f.events.some((event) => event.startsWith("release:")));
        await gate;
        return "share-sheet-closed";
      },
      new AbortController().signal,
    );
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(f.events, ["retain:replay-export", "list", "open:replay-export"]);
    finish();
    assert.equal(await job, "share-sheet-closed");
    assert.deepEqual(f.events.slice(-2), [
      "release:blob:original",
      "unlease:replay-export",
    ]);
  }
});
test("failed sharing/download releases source and lease without modifying the record", async () => {
  const f = repository(),
    before = JSON.stringify(record);
  await assert.rejects(
    exportSavedReplay(
      f.api,
      record.id,
      "video",
      async () => {
        throw Error("share failed");
      },
      new AbortController().signal,
    ),
    /share failed/,
  );
  assert.deepEqual(f.events.slice(-2), [
    "release:blob:original",
    "unlease:replay-export",
  ]);
  assert.equal(JSON.stringify(record), before);
});
test("cancellation during opening releases delayed URI and never opens export UI", async () => {
  const f = repository(),
    abort = new AbortController();
  let opened!: () => void, finish!: (uri: string) => void;
  const began = new Promise<void>((resolve) => (opened = resolve)),
    gate = new Promise<string>((resolve) => (finish = resolve));
  f.api.open = async () => {
    opened();
    return gate;
  };
  let exports = 0;
  const job = exportSavedReplay(
    f.api,
    record.id,
    "video",
    async () => {
      exports++;
      return "download-requested";
    },
    abort.signal,
  );
  await began;
  abort.abort();
  finish("blob:late");
  await assert.rejects(job, { name: "AbortError" });
  assert.equal(exports, 0);
  assert.deepEqual(f.events.slice(-2), ["release:blob:late", "unlease:replay-export"]);
});
test("pre-cancel, missing replay and opening failure do not leak ownership", async () => {
  const abort = new AbortController();
  abort.abort();
  const f = repository();
  await assert.rejects(
    exportSavedReplay(
      f.api,
      record.id,
      "report",
      async () => "download-requested",
      abort.signal,
    ),
    { name: "AbortError" },
  );
  assert.deepEqual(f.events, []);
  await assert.rejects(
    exportSavedReplay(
      f.api,
      "replay-missing",
      "report",
      async () => "download-requested",
      new AbortController().signal,
    ),
    /no longer saved/,
  );
  assert.equal(f.events.at(-1), "unlease:replay-missing");
  const broken = repository();
  broken.api.open = async () => {
    throw Error("missing file");
  };
  await assert.rejects(
    exportSavedReplay(
      broken.api,
      record.id,
      "report",
      async () => "download-requested",
      new AbortController().signal,
    ),
    /missing file/,
  );
  assert.equal(broken.events.at(-1), "unlease:replay-export");
});
test("report artifact is validated, portable provenance with no video/archive or unrelated storage fields", () => {
  const extended = {
    ...record,
    privateLocation: "UNRELATED_SECRET",
    analysis: { ...record.analysis, token: "UNRELATED_SECRET" },
    report: {
      ...record.report!,
      measurement: { ...record.report!.measurement, secret: "UNRELATED_SECRET" },
    },
  };
  const before = JSON.stringify(extended),
    artifact = replayReportArtifact(extended, "2026-11-16T13:00:00.000Z"),
    parsed = JSON.parse(artifact);
  assert.equal(parsed.format, "breakaway-replay-report");
  assert.equal(parsed.scope, "report-provenance-only");
  assert.equal(parsed.video.contentHash, null);
  assert.match(parsed.notice, /not an importable replay archive/);
  assert.equal(parsed.replay.report.measurement.start, 0.2);
  assert.deepEqual(parsed.replay.tags, ["Left foot"]);
  assert.doesNotMatch(artifact, /UNRELATED_SECRET/);
  assert.equal(JSON.stringify(extended), before);
  assert.throws(
    () =>
      replayReportArtifact({
        ...record,
        report: {
          ...record.report!,
          measurement: { distance: "5", start: 9, end: null },
        },
      }),
    /validated/,
  );
  assert.equal(
    JSON.parse(replayReportArtifact({ ...record, report: undefined })).replay.report,
    null,
  );
  assert.equal(replayExportName(record, "report"), "breakaway-replay-export-report.json");
});
test("container extension follows signature bytes rather than a stored filename", () => {
  const encoded = (value: string) => new TextEncoder().encode(value);
  assert.equal(replayContainer(encoded("0000ftypisom0000")).extension, "mp4");
  assert.equal(replayContainer(encoded("0000ftypqt  0000")).extension, "mov");
  assert.equal(
    replayContainer(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...encoded("webm")]))
      .extension,
    "webm",
  );
  assert.equal(
    replayContainer(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...encoded("matroska")]))
      .extension,
    "mkv",
  );
  assert.equal(replayContainer(encoded("unknown bytes")).extension, "bin");
  assert.equal(replayContainer(new Uint8Array()).mime, "application/octet-stream");
});
