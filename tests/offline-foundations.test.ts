import { expandedDrills } from "../src/data/catalog-expansion";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { offlineDrills, offlinePrograms, offlineSummary } from "../src/offline/manifest";
import { focusDrills } from "../src/data/focus-drills";
import ledger from "../src/offline/asset-ledger.json";
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
test("offline ledger matches actual owned files and active video registry, counts shared bytes once", () => {
  const review = JSON.parse(
    read("assets/drill-demos/coverage-review-2026-11-16.json").toString(),
  );
  assert.equal(offlineSummary.drills, 100);
  assert.equal(offlineSummary.instructions, 100);
  assert.equal(offlineSummary.photos, 30);
  assert.equal(offlineSummary.videos, 19);
  assert.equal(offlineSummary.videoBytes, review.activeVideoBytes);
  assert.deepEqual(
    offlineSummary.missingVideos.map((x) => x.id).sort(),
    [
      ...review.unfilledDrillIds,
      ...focusDrills.map((d) => d.id),
      ...expandedDrills.map((d) => d.id),
    ].sort(),
  );
  assert.equal(new Set(ledger.assets.map((x) => x.file)).size, ledger.assets.length);
  for (const asset of ledger.assets) {
    const raw = read(asset.file);
    assert.equal(raw.byteLength, asset.bytes, asset.file);
    assert.equal(
      createHash("sha256").update(raw).digest("hex"),
      asset.sha256,
      asset.file,
    );
  }
  const videoMapping = ledger.assets
    .filter((x) => x.kind === "video")
    .flatMap((x) => x.drillIds.map((id) => [id, x.file]))
    .sort();
  assert.deepEqual(
    videoMapping,
    review.clips
      .flatMap((x: { file: string; drillIds: string[] }) =>
        x.drillIds.map((id) => [id, x.file]),
      )
      .sort(),
  );
});
test("each program measures the union of all weeks, with gaps retained and no duplicate asset charges", () => {
  assert.deepEqual(
    offlinePrograms.map((x) => [x.name, x.ids.length, x.videos]),
    [
      ["Midfielder", 9, 6],
      ["Defender", 10, 6],
      ["Forward", 11, 6],
      ["Goalkeeper", 7, 3],
      ["Weaker foot", 8, 4],
    ],
  );
  for (const program of offlinePrograms) {
    assert.equal(program.instructions, program.ids.length);
    assert.equal(program.photos, program.ids.length);
    assert.equal(program.videos + program.missingVideoIds.length, program.ids.length);
    assert.ok(program.ids.every((id) => offlineDrills.some((drill) => drill.id === id)));
    assert.equal(
      program.bytes,
      ledger.assets
        .filter((x) => x.drillIds.some((id) => program.ids.includes(id)))
        .reduce((n, x) => n + x.bytes, 0),
    );
  }
});
