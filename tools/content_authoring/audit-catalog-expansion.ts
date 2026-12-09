/** Rebuild the review ledger after authored content changes. Does not fetch or mutate user data. */
import { writeFileSync } from "node:fs";
import { drills } from "../../src/data/drills";
import {
  expansionDefinitions,
  expansionDrillReferences,
} from "../../src/data/catalog-expansion";
import { combinedCatalog } from "../../src/domain/training";
import { offlineSummary } from "../../src/offline/manifest";
import ledger from "../../src/offline/asset-ledger.json";
import { professionalDrillReferences } from "../../src/data/drill-professional-references";
const catalog = combinedCatalog(drills, {});
const countBy = (key: "skill" | "space" | "level") =>
  Object.fromEntries(
    [...new Set(catalog.map((d) => d[key]))].map((value) => [
      value,
      catalog.filter((d) => d[key] === value).length,
    ]),
  );
const currentCoverage = {
  activeDrills: catalog.length,
  writtenGuides: offlineSummary.instructions,
  stages: catalog.reduce((total, d) => total + (d.variants?.length ?? 0), 0),
  photographedDrillMappings: offlineSummary.photos,
  coreActionVideoMappings: offlineSummary.videos,
  distinctBundledVideos: ledger.assets.filter((asset) => asset.kind === "video").length,
  drillsWithoutBundledVideo: offlineSummary.missingVideos.length,
  exactFullRoutineVideosVerified: 0,
};
const report = {
  reviewedOn: "2026-12-01",
  scope:
    "Current 100-drill catalog; historical dated media inventories retain their original 30-drill cohort.",
  authorship:
    "62 original app-authored practices informed by primary coaching principles. Sources do not certify or endorse the app routines, stage counts, timing or translations.",
  validationLimits:
    "Editorial, schema, localization and automated planner review; no physical coaching trial or new filmed demonstrations accepted.",
  currentCoverage,
  counts: {
    byFocus: countBy("skill"),
    bySpace: countBy("space"),
    byLevel: countBy("level"),
    goalkeeperSpecific: catalog.filter((d) => d.id.startsWith("keeper-")).length,
  },
  videoScope:
    "19 IDs have existing licensed offline core-action examples across 16 distinct clips. These are not 19 verified complete routines. No expansion ID borrows these assets. Professional online references are audited separately.",
  professionalOnlineReferenceReview: {
    reviewedOn: "2026-12-02",
    drillMappings: Object.keys(professionalDrillReferences).length,
    scope: "core-action-only; no complete routine or all-stage certification",
    coverageFile: "professional-video-coverage-2026-12-02.json",
  },
  missingVideoMeaning:
    "Bundled offline video only; does not mean no professional online reference.",
  missingVideoIds: offlineSummary.missingVideos.map((d) => d.id),
  newDrills: expansionDefinitions.map((d) => ({
    id: d.id,
    name: d.name[0],
    nameEs: d.name[1],
    focus: d.skill,
    gear: d.gear,
    space: d.space,
    level: d.level,
    recommendedPositions: d.recommendedPositions ?? null,
    workSeconds: d.work,
    restSeconds: d.rest,
    stageCounts: d.counts,
    ...expansionDrillReferences[d.id],
  })),
};
writeFileSync(
  new URL("../../docs/research/catalog-expansion-2026-12-01.json", import.meta.url),
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify({ currentCoverage, counts: report.counts }, null, 2));
