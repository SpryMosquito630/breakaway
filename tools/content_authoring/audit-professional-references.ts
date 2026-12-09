/** Current online reference coverage, kept separate from the bundled asset ledger. */
import { writeFileSync } from "node:fs";
import { drills } from "../../src/data/drills";
import { keeperDrills } from "../../src/domain/training";
import {
  professionalDrillReferences,
  professionalReferenceSources,
} from "../../src/data/drill-professional-references";
import { offlineDrills, offlineSummary } from "../../src/offline/manifest";
const catalog = [...drills, ...keeperDrills];
const matched = Object.keys(professionalDrillReferences).sort();
const report = {
  reviewedOn: "2026-12-02",
  scope:
    "Reviewed professional core-action examples, played through the official inline provider. No complete routine or all-stage certification; no new offline assets.",
  counts: {
    catalog: catalog.length,
    professionalOnlineReferences: matched.length,
    originalSourceVideos: Object.keys(professionalReferenceSources).length,
    professionalReferencesAlongsideExistingOfflineExample: matched.filter(
      (id) => offlineDrills.find((d) => d.id === id)?.video,
    ).length,
    newOnlineReferencesWithoutOfflineVideo: matched.filter(
      (id) => !offlineDrills.find((d) => d.id === id)?.video,
    ).length,
    withoutProfessionalOnlineReference: catalog.length - matched.length,
    existingOfflineVideoMappings: offlineSummary.videos,
    withoutOfflineVideo: offlineSummary.missingVideos.length,
    completeRoutinesVerified: 0,
  },
  sources: professionalReferenceSources,
  referencesByCreator: Object.fromEntries(
    [
      ...new Set(
        Object.values(professionalReferenceSources).map((source) => source.creator),
      ),
    ]
      .sort()
      .map((creator) => [
        creator,
        matched.filter((id) => professionalDrillReferences[id].source.creator === creator)
          .length,
      ]),
  ),
  matches: matched.map((id) => ({ drillId: id, ...professionalDrillReferences[id] })),
  withoutProfessionalOnlineReference: catalog
    .filter((d) => !matched.includes(d.id))
    .map((d) => d.id),
  withoutOfflineVideo: offlineSummary.missingVideos.map((d) => d.id),
};
writeFileSync(
  new URL(
    "../../docs/research/professional-video-coverage-2026-12-02.json",
    import.meta.url,
  ),
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report.counts, null, 2));
