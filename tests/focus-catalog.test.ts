import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { drills } from "../src/data/drills";
import { focusDrills, focusDrillReferences } from "../src/data/focus-drills";
import { allowed, goals, initialData, matchPlan, makeSession } from "../src/domain/model";
import { planForDate } from "../src/domain/planning";
import { restoreAppData } from "../src/domain/storage";
import { coachDrills } from "../src/coachAi/recommendations";

const newGoals = ["Finishing", "Defending", "Quickness", "Stamina"] as const;
test("new focuses select actual authored drills under both initial and rotating planning", () => {
  for (const goal of newGoals) {
    assert.ok(goals.includes(goal));
    const profile = {
      ...initialData().profile,
      goal,
      gear: ["markers", "wall"],
      space: "Open space",
    };
    const historicalEntries = focusDrills.filter((d) => d.skill === goal);
    assert.equal(historicalEntries.length, goal === "Finishing" ? 3 : 2);
    const entries = drills.filter((d) => d.skill === goal);
    assert.ok(matchPlan(drills, profile).some((id) => entries.some((d) => d.id === id)));
    for (const day of [2, 4, 6]) {
      const plan = planForDate(drills, profile, [], new Date(2026, 10, day), false);
      assert.equal(new Set(plan).size, 3);
      assert.ok(
        plan.every((id) =>
          allowed(
            drills.find((d) => d.id === id)!,
            profile,
          ),
        ),
      );
      assert.ok(plan.some((id) => entries.some((d) => d.id === id)));
    }
    const data = { ...initialData(), profile };
    const suggestions = coachDrills(
      `Where should I start with ${goal.toLowerCase()}?`,
      data,
      drills,
    );
    assert.ok(suggestions.length > 0);
    assert.ok(suggestions.every((d) => d.skill === goal));
  }
});
test("actual finishing shots require a target setup while setup rehearsal fits limited space", () => {
  const base = initialData().profile;
  for (const drill of focusDrills.filter(
    (d) => d.skill === "Finishing" && d.id !== "finish-setup-rehearsal",
  )) {
    assert.equal(allowed(drill, base), false);
    assert.equal(allowed(drill, { ...base, space: "Open space" }), false);
    assert.equal(allowed(drill, { ...base, gear: ["markers", "wall"] }), false);
    assert.equal(
      allowed(drill, { ...base, gear: ["markers", "wall"], space: "Open space" }),
      true,
    );
  }
  const rehearsal = focusDrills.find((d) => d.id === "finish-setup-rehearsal")!;
  assert.ok(allowed(rehearsal, base));
  assert.deepEqual(rehearsal.gear, []);
  assert.equal(rehearsal.skill, "Finishing");
  assert.equal(rehearsal.space, "Small space");
  for (const variant of rehearsal.variants!) {
    assert.match(variant.steps.join(" "), /stopping before contact/);
    assert.match(variant.steps.join(" "), /Do not kick or shoot/);
    assert.match(variant.tip, /does not train shot power or measure shooting accuracy/);
  }
  for (const goal of newGoals.slice(1))
    assert.ok(focusDrills.some((d) => d.skill === goal && allowed(d, base)));
});
test("new and legacy saved profiles retain manual plan order, history and active snapshots", () => {
  for (const goal of goals) {
    const data = initialData();
    data.onboarded = true;
    data.profile = {
      ...data.profile,
      goal,
      gear: ["markers", "wall"],
      space: "Open space",
    };
    data.plan = ["weak", "sole", "inside"];
    data.planCustomized = true;
    data.active = makeSession(data.plan, 15, 1_000, drills);
    data.history = [
      {
        id: "saved",
        date: new Date(2026, 10, 1).toISOString(),
        seconds: 30,
        done: 1,
        skipped: 0,
        total: 1,
        completed: true,
      },
    ];
    const restored = restoreAppData(JSON.stringify(data), drills, 1_000);
    assert.equal(restored.profile.goal, goal);
    assert.equal(restored.onboarded, true);
    assert.equal(restored.version, 1);
    assert.deepEqual(restored.plan, data.plan);
    assert.equal(JSON.stringify(restored.history), JSON.stringify(data.history));
    assert.deepEqual({ ...restored.active?.snapshots }, data.active.snapshots);
  }
});
test("research references disclose original adaptation and absent media without borrowing old assets", () => {
  for (const drill of focusDrills) {
    const ref = focusDrillReferences[drill.id];
    assert.match(
      ref.url,
      /^https:\/\/(www\.fifatrainingcentre\.com|www\.thefa\.com)\/.+/,
    );
    assert.equal(ref.video, "unavailable");
    assert.equal(ref.photograph, "unavailable");
    assert.match(ref.adaptation, /Original solo adaptation/);
    for (const file of [
      "drill-demos",
      "drill-direct-demos",
      "drill-online-demos",
      "drill-media",
    ])
      assert.ok(
        !readFileSync(
          new URL(`../src/data/${file}.ts`, import.meta.url),
          "utf8",
        ).includes(`\"${drill.id}\"`),
      );
  }
});
