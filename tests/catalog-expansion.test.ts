import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { drills } from "../src/data/drills";
import {
  expandedDrills,
  expansionDefinitions,
  expansionDrillReferences,
} from "../src/data/catalog-expansion";
import {
  ageBands,
  allowed,
  goals,
  initialData,
  makeSession,
  positions,
  recommendedForPosition,
  type Profile,
} from "../src/domain/model";
import { adaptDrill, planForDate } from "../src/domain/planning";
import { combinedCatalog } from "../src/domain/training";
import { restoreAppData } from "../src/domain/storage";
import { offlineDrills, offlineSummary } from "../src/offline/manifest";
import { professionalDrillReferences } from "../src/data/drill-professional-references";
const catalog = combinedCatalog(drills, {});
const gearSets = [
  [],
  ["wall"],
  ["markers"],
  ["partner"],
  ["wall", "markers"],
  ["wall", "partner"],
  ["markers", "partner"],
  ["wall", "markers", "partner"],
];

test("the appended catalog contains exactly 100 unique complete routines across every supported focus", () => {
  assert.equal(catalog.length, 100);
  assert.equal(expandedDrills.length, 62);
  assert.equal(new Set(catalog.map((d) => d.id)).size, 100);
  assert.equal(new Set(catalog.map((d) => d.name)).size, 100);
  assert.equal(new Set(catalog.map((d) => d.steps.join("\n"))).size, 100);
  assert.equal(new Set(expansionDefinitions.map((d) => d.distinction)).size, 62);
  for (const goal of goals)
    assert.ok(
      catalog.some((d) => d.skill === goal),
      goal,
    );
  for (const d of expandedDrills) {
    assert.ok(d.steps.length >= 3, d.id);
    assert.ok(
      d.steps.every((step) => step.length > 40),
      d.id,
    );
    assert.equal(d.variants?.length, 3, d.id);
    assert.equal(new Set(d.variants!.map((v) => v.steps.at(-1))).size, 3, d.id);
    assert.ok(
      d.gear.every((g) => ["markers", "wall", "partner"].includes(g)),
      d.id,
    );
    assert.ok(["New to training", "Some experience"].includes(d.level), d.id);
  }
});

test("every new routine has an auditable primary coaching source and honest media/trial limits", () => {
  const audit = JSON.parse(
    readFileSync(
      new URL("../docs/research/catalog-expansion-2026-12-01.json", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(
    audit.newDrills.map((d: { id: string }) => d.id),
    expandedDrills.map((d) => d.id),
  );
  for (const d of expandedDrills) {
    const ref = expansionDrillReferences[d.id];
    assert.match(
      ref.url,
      /^https:\/\/(www\.fifatrainingcentre\.com|www\.thefa\.com|www\.usyouthsoccer\.org)\//,
      d.id,
    );
    assert.ok(ref.principle.length > 30, d.id);
    assert.ok(ref.distinction.length > 50, d.id);
    assert.ok(ref.development.length > 50, d.id);
    assert.equal(
      ref.video,
      professionalDrillReferences[d.id] ? "online-core-action-reference" : "unavailable",
      d.id,
    );
    assert.equal(ref.offlineVideo, "unavailable", d.id);
    assert.equal(ref.fullRoutineVideo, "unavailable", d.id);
    assert.equal(ref.photograph, "unavailable", d.id);
    assert.equal(ref.fullRoutineVerified, false, d.id);
    assert.equal(ref.physicalCoachingTrial, false, d.id);
    const offline = offlineDrills.find((x) => x.id === d.id)!;
    assert.equal(offline.instructions, true, d.id);
    assert.equal(offline.video, false, d.id);
    assert.equal(offline.photo, false, d.id);
  }
  assert.deepEqual(audit.currentCoverage, {
    activeDrills: 100,
    writtenGuides: 100,
    stages: 300,
    photographedDrillMappings: 30,
    coreActionVideoMappings: 19,
    distinctBundledVideos: 16,
    drillsWithoutBundledVideo: 81,
    exactFullRoutineVideosVerified: 0,
  });
  assert.equal(offlineSummary.videos, 19);
  assert.equal(offlineSummary.missingVideos.length, 81);
});

test("generated plans respect age, position, space and equipment across onboarding combinations", () => {
  for (const position of positions)
    for (const goal of goals)
      for (const ageBand of ageBands)
        for (const experience of ["New to training", "Some experience"])
          for (const space of ["Small space", "Open space"])
            for (const gear of gearSets) {
              const profile: Profile = {
                ...initialData().profile,
                position,
                goal,
                ageBand,
                experience,
                space,
                gear,
              };
              const plan = planForDate(
                catalog,
                profile,
                [],
                new Date(2026, 11, 7, 12),
                false,
              );
              assert.equal(new Set(plan).size, 3, JSON.stringify(profile));
              for (const id of plan) {
                const d = catalog.find((row) => row.id === id)!;
                assert.ok(
                  d && allowed(d, profile) && recommendedForPosition(d, profile),
                  id,
                );
                if (position !== "Goalkeeper") assert.ok(!id.startsWith("keeper-"), id);
              }
            }
});

test("every appended routine is reachable through actual dated rotation, including all six new keeper roles", () => {
  const seen = new Set<string>();
  const keeperRoleSeen = new Set<string>();
  for (const position of [...positions, undefined])
    for (const goal of goals) {
      const profile: Profile = {
        ...initialData().profile,
        position,
        goal,
        space: "Open space",
        gear: ["markers", "wall", "partner"],
      };
      for (let week = 0; week < 80; week++) {
        const plan = planForDate(
          catalog,
          profile,
          [],
          new Date(2026, 11, 7 + week * 7, 12),
          false,
        );
        for (const id of plan) seen.add(id);
        if (position === "Goalkeeper" && goal === "Dribbling")
          for (const id of plan) if (id.startsWith("keeper-")) keeperRoleSeen.add(id);
      }
    }
  for (const d of expandedDrills) assert.ok(seen.has(d.id), `unreachable: ${d.id}`);
  for (const d of expandedDrills.filter((d) => d.id.startsWith("keeper-")))
    assert.ok(keeperRoleSeen.has(d.id), `not reserved as role support: ${d.id}`);
});

test("new session stages round-trip while legacy saved plans, revisions and snapshots stay intact", () => {
  for (const d of expandedDrills) {
    const adapted = adaptDrill(d, []);
    const active = makeSession([d.id], 10, 1_000, [adapted]);
    const original = initialData();
    original.plan = ["weak", "sole", "inside"];
    original.planCustomized = true;
    original.active = active;
    const restored = restoreAppData(JSON.stringify(original), catalog, 1_000);
    assert.deepEqual(restored.plan, original.plan, d.id);
    assert.deepEqual({ ...restored.active?.snapshots }, active.snapshots, d.id);
    assert.equal(restored.active?.ids[0], d.id, d.id);
    assert.equal(restored.version, 1, d.id);
  }
});
