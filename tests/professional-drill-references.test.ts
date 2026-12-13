import test from "node:test";
import assert from "node:assert/strict";
import {
  getProfessionalDrillReference,
  professionalDrillReferences,
  professionalReferenceSources,
} from "../src/data/drill-professional-references";
import { drills } from "../src/data/drills";
import { keeperDrills } from "../src/domain/training";
import { canEmbedYoutubeDemo, validYoutubeDemo } from "../src/domain/drillVideo";
import { offlineDrills, offlineSummary } from "../src/offline/manifest";
import providerEvidence from "../docs/research/7mlc-provider-2026-12-02.json";
import additionalProviderEvidence from "../docs/research/professional-video-provider-2026-12-02.json";
import { createRequire } from "node:module";

test("professional references use original reviewed creator sources and bounded core actions", () => {
  const catalog = new Set([...drills, ...keeperDrills].map((d) => d.id));
  assert.equal(Object.keys(professionalDrillReferences).length, 100);
  assert.deepEqual(
    new Set(Object.keys(professionalDrillReferences)),
    new Set([...catalog].filter((id) => id !== "finish-setup-rehearsal")),
  );
  assert.equal(getProfessionalDrillReference("finish-setup-rehearsal"), undefined);
  for (const [id, demo] of Object.entries(professionalDrillReferences)) {
    assert.ok(catalog.has(id), id);
    assert.ok(validYoutubeDemo(demo), id);
    assert.equal(demo.scope, "core-action");
    assert.equal(demo.match.fullRoutineVerified, false);
    assert.equal(demo.match.allStagesVerified, false);
    assert.ok(demo.source.channelId.startsWith("UC"));
    assert.equal(
      demo.credit,
      demo.source.creator === "7mlc"
        ? "7MLC · Michael Lewis Cunningham"
        : demo.source.creator,
    );
    assert.equal(demo.source.videoId, demo.videoId);
    assert.equal(demo.source.page, demo.page);
    assert.equal(demo.page, `https://www.youtube.com/watch?v=${demo.videoId}`);
    assert.equal(demo.source.rights.offlineRedistribution, "not-cleared");
    assert.equal(demo.source.rights.delivery, "official-player-only");
    assert.ok(!("source" in demo.source), "no direct media stream or bundled source");
    assert.ok(demo.endSeconds <= demo.source.durationSeconds, id);
    assert.ok(demo.endSeconds - demo.startSeconds >= 5, id);
    assert.ok(demo.match.evidenceTimestamps.length >= 3, id);
    for (const time of demo.match.evidenceTimestamps) {
      assert.ok(time >= demo.startSeconds && time < demo.endSeconds, id);
    }
    assert.ok(demo.match.footAndDirection.length > 30, id);
    assert.ok(demo.match.setupDifferences.length > 0, id);
    assert.ok(demo.viewerCopy?.es.limit.trim(), id);
    assert.notEqual(demo.viewerCopy?.es.limit, demo.limit, id);
    assert.ok(demo.limit.length < 155, "viewer limits stay concise");
    assert.equal(getProfessionalDrillReference(id), demo);
  }
  for (const id of ["custom", "__proto__", "constructor", "toString", "keeper-catch"]) {
    assert.equal(getProfessionalDrillReference(id), undefined, id);
  }
});

test("in-app playback needs actual current provider evidence and the existing older-age gate", () => {
  for (const source of Object.values(professionalReferenceSources)) {
    const batch = [providerEvidence, ...additionalProviderEvidence.batches].find(
      (candidate) =>
        candidate.response.items.some(
          (item) =>
            item.id === source.videoId &&
            candidate.retrievedAt === source.providerReview.checkedAt,
        ),
    )!;
    assert.ok(batch, source.videoId);
    const item = batch.response.items.find((item) => item.id === source.videoId)!;
    assert.equal(item.status.madeForKids, source.madeForKids);
    assert.equal(item.status.embeddable, source.embeddable);
    assert.equal(item.snippet.channelId, source.channelId);
    assert.equal(source.providerReview.checkedAt, batch.retrievedAt);
    assert.equal(source.providerReview.expiresAt, batch.expiresAt);
    assert.equal(item.status.privacyStatus, "public");
    const demo = Object.values(professionalDrillReferences).find(
      (candidate) => candidate.videoId === source.videoId,
    )!;
    assert.ok(demo);
    assert.equal(
      canEmbedYoutubeDemo(demo, "adult", Date.parse(batch.retrievedAt) + 1),
      true,
    );
    assert.equal(
      canEmbedYoutubeDemo(demo, "under13", Date.parse(batch.retrievedAt) + 1),
      false,
    );
  }
  const demo = professionalDrillReferences["toe-taps"];
  const checked = Date.parse(demo.providerReview!.checkedAt);
  const expires = Date.parse(demo.providerReview!.expiresAt);
  assert.ok(expires - checked <= 30 * 24 * 60 * 60 * 1000);
  for (const age of ["adult", "13to17"] as const) {
    assert.equal(canEmbedYoutubeDemo(demo, age, checked + 1), true);
    assert.equal(canEmbedYoutubeDemo(demo, age, expires - 1), true);
    assert.equal(canEmbedYoutubeDemo(demo, age, expires), false);
    assert.equal(canEmbedYoutubeDemo(demo, age, checked - 1), false);
    assert.equal(
      canEmbedYoutubeDemo({ ...demo, madeForKids: "unknown" }, age, checked + 1),
      false,
    );
    assert.equal(
      canEmbedYoutubeDemo({ ...demo, madeForKids: true }, age, checked + 1),
      false,
    );
  }
  assert.equal(canEmbedYoutubeDemo(demo, "under13", checked + 1), false);
  assert.equal(canEmbedYoutubeDemo(demo, undefined, checked + 1), false);
  for (const review of [
    {
      ...demo.providerReview!,
      expiresAt: new Date(checked + 31 * 86400000).toISOString(),
    },
    { ...demo.providerReview!, checkedAt: "invalid" },
    { ...demo.providerReview!, expiresAt: demo.providerReview!.checkedAt },
  ]) {
    assert.equal(
      canEmbedYoutubeDemo({ ...demo, providerReview: review }, "adult", checked + 1),
      false,
    );
  }
  assert.equal(validYoutubeDemo({ ...demo, credit: "" }), false);
  assert.equal(validYoutubeDemo({ ...demo, page: `${demo.page}&malicious=1` }), false);
});

test("professional online references never fill the offline video ledger or certify unsupported routines", () => {
  assert.equal(offlineSummary.drills, 101);
  assert.equal(offlineSummary.videos, 19);
  assert.equal(offlineSummary.missingVideos.length, 82);
  for (const id of ["dribble-cruyff", "dribble-double-touch", "receive-wall-turn-away"]) {
    assert.ok(professionalDrillReferences[id], id);
    assert.equal(offlineDrills.find((d) => d.id === id)?.video, false, id);
  }
  for (const id of ["keeper-catch", "custom-session"]) {
    assert.equal(getProfessionalDrillReference(id), undefined, id);
  }
});

test("library availability includes eligible professional references and keeps offline examples for younger or expired profiles", async () => {
  const require = createRequire(import.meta.url);
  for (const extension of [".mp4", ".jpg", ".webp", ".png"]) {
    require.extensions[extension] = (module, filename) => {
      module.exports = filename;
    };
  }
  const { hasAvailableDrillVideo } = await import("../src/data/drill-video-availability");
  const { getDrillDemo } = await import("../src/data/drill-demos");
  assert.equal(getDrillDemo("finish-setup-rehearsal"), undefined);
  const catalog = [...drills, ...keeperDrills];
  const sources = Object.values(professionalReferenceSources);
  const current =
    Math.max(...sources.map((source) => Date.parse(source.providerReview.checkedAt))) + 1;
  const expired =
    Math.max(...sources.map((source) => Date.parse(source.providerReview.expiresAt))) + 1;
  assert.equal(
    catalog.filter((drill) => hasAvailableDrillVideo(drill.id, "adult", current)).length,
    100,
  );
  assert.equal(
    catalog.filter((drill) => hasAvailableDrillVideo(drill.id, "13to17", current)).length,
    100,
  );
  assert.equal(
    catalog.filter((drill) => hasAvailableDrillVideo(drill.id, "under13", current))
      .length,
    19,
  );
  assert.equal(
    catalog.filter((drill) => hasAvailableDrillVideo(drill.id, undefined, current))
      .length,
    19,
  );
  assert.equal(
    catalog.filter((drill) => hasAvailableDrillVideo(drill.id, "adult", expired)).length,
    19,
  );
  assert.equal(hasAvailableDrillVideo("custom-test", "adult", current), false);
  for (const ageBand of ["under13", "13to17", "adult"] as const)
    assert.equal(
      hasAvailableDrillVideo("finish-setup-rehearsal", ageBand, current),
      false,
    );
});
