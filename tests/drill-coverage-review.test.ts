import { expansionDrillReferences } from "../src/data/catalog-expansion";
import { focusDrillReferences } from "../src/data/focus-drills";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { drills } from "../src/data/drills";
import { keeperDrills } from "../src/domain/training";
import { youtubeDrillDemos } from "../src/data/drill-online-demos";
import { canEmbedYoutubeDemo, validYoutubeDemo } from "../src/domain/drillVideo";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url));

test("dated media inventory matches active registry precedence, catalog gaps and decoded asset evidence", () => {
  const review = JSON.parse(
    read("assets/drill-demos/coverage-review-2026-11-16.json").toString(),
  );
  const active = new Map<string, string>();
  for (const file of ["src/data/drill-demos.ts", "src/data/drill-direct-demos.ts"]) {
    const source = read(file).toString().split("export type DrillDemoEntry")[0];
    for (const match of source.matchAll(
      /^  (?:"([^"]+)"|([\w-]+)): \{\n(?:(?!^  \},).)*?source: require\("\.\.\/\.\.\/(assets\/[^\"]+\.mp4)"\)/gms,
    )) {
      active.set(match[1] || match[2], match[3]);
    }
  }
  const catalog = new Set(
    [...drills, ...keeperDrills]
      .filter((d) => !focusDrillReferences[d.id] && !expansionDrillReferences[d.id])
      .map((drill) => drill.id),
  );
  const recorded = new Map<string, string>();
  const hashes = new Set<string>();
  let bytes = 0;
  for (const clip of review.clips) {
    const asset = read(clip.file);
    assert.equal(asset.byteLength, clip.bytes, clip.file);
    assert.equal(
      createHash("sha256").update(asset).digest("hex"),
      clip.sha256,
      clip.file,
    );
    assert.ok(!hashes.has(clip.sha256), "distinct clips must have distinct content");
    hashes.add(clip.sha256);
    assert.equal(clip.streams.length, 1, "silent video only");
    assert.equal(clip.streams[0].codec_name, "h264");
    assert.equal(clip.streams[0].pix_fmt, "yuv420p");
    assert.ok(clip.durationSeconds > 0 && clip.durationSeconds < 30);
    assert.ok(clip.bytes < 3 * 1024 * 1024);
    for (const id of clip.drillIds) {
      assert.ok(catalog.has(id), id);
      assert.ok(!recorded.has(id), id);
      recorded.set(id, clip.file);
    }
    bytes += clip.bytes;
  }
  assert.deepEqual([...recorded].sort(), [...active].sort());
  assert.equal(review.catalogCount, catalog.size);
  assert.equal(review.coveredDrillCount, active.size);
  assert.equal(review.distinctActiveClipCount, new Set(active.values()).size);
  assert.equal(review.activeVideoBytes, bytes);
  assert.deepEqual(
    review.unfilledDrillIds,
    [...catalog].filter((id) => !active.has(id)).sort(),
  );
  const briefs = read("docs/drill-filming-gaps.md").toString();
  for (const id of review.unfilledDrillIds) assert.ok(briefs.includes(`(\`${id}\`)`), id);
});

test("gap ledger separates bundled footage, external references and missing videos", () => {
  const review = JSON.parse(
    read("assets/drill-demos/coverage-review-2026-11-16.json").toString(),
  );
  const ledger = review.unfilledDelivery;
  assert.deepEqual(
    ledger.map((row: any) => row.drillId),
    review.unfilledDrillIds,
  );
  let references = 0;
  let embeds = 0;
  for (const row of ledger) {
    assert.equal(row.offlineStatus, "missing");
    assert.equal(row.fullRoutineVerified, false);
    const demo = youtubeDrillDemos[row.drillId];
    if (!demo || !validYoutubeDemo(demo)) {
      assert.equal(row.online, null, row.drillId);
      continue;
    }
    references++;
    const eligible = canEmbedYoutubeDemo(demo, "adult");
    if (eligible) embeds++;
    assert.equal(row.online.page, demo.page);
    assert.equal(row.online.startSeconds, demo.startSeconds);
    assert.equal(row.online.endSeconds, demo.endSeconds);
    assert.equal(row.online.limits, demo.limit);
    assert.equal(row.online.scope, "partial-routine-technique-reference");
    assert.equal(
      row.online.delivery,
      eligible ? "official-embed-eligible" : "external-link-only",
    );
  }
  assert.deepEqual(review.unfilledDeliveryCounts, {
    offlineMissing: ledger.length,
    externalTechniqueReferenceOnly: references,
    noVideoReference: ledger.length - references,
    officialEmbedEligible: embeds,
    newCompleteRoutinesAccepted: 0,
  });
  assert.equal(review.coveredDrillCount + ledger.length, review.catalogCount);
});
