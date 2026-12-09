import test from "node:test";
import assert from "node:assert/strict";
import { initialData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { deriveProgression } from "../src/progression/engine";
import {
  presentProgression,
  presentProgressionEntity,
  presentPersonalBest,
  progressionSpanish,
  progressionText,
  progressionTemplates,
  progressionTemplate,
} from "../src/i18n/progressionCopy";
const now = new Date(2026, 10, 17, 12);
function snapshot() {
  return deriveProgression(initialData(), drills, now);
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}
test("all authored progression labels translate with complete placeholders in both locales", () => {
  for (const key of Object.keys(
    progressionSpanish,
  ) as (keyof typeof progressionSpanish)[]) {
    assert.equal(progressionText(key, "en"), key);
    assert.notEqual(progressionText(key, "es"), key);
  }
  for (const key of Object.keys(
    progressionTemplates,
  ) as (keyof typeof progressionTemplates)[]) {
    const slots = (s: string) => [...s.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]).sort();
    assert.deepEqual(
      slots(progressionTemplates[key].en),
      slots(progressionTemplates[key].es),
    );
    for (const locale of ["en", "es"] as const)
      assert.doesNotMatch(
        progressionTemplate(
          key,
          Object.fromEntries(slots(progressionTemplates[key].en).map((s) => [s, 17])),
          locale,
        ),
        /\{[^{}]+\}/,
      );
  }
  assert.throws(() => progressionTemplate("meter", {}, "es"), /Missing progression/);
});
test("every canonical badge, challenge and node translates; XP, IDs and state stay intact", () => {
  for (const count of [1, 2, 3]) {
    const data = initialData();
    data.profile.days = ["Mon", "Wed", "Fri"].slice(0, count);
    data.history = [
      {
        id: "real-practice",
        date: now.toISOString(),
        seconds: 120,
        done: 1,
        skipped: 0,
        total: 1,
        completed: true,
        drills: [
          { id: drills[0].id, version: 1, difficulty: 1, seconds: 120, status: "done" },
        ],
      },
    ];
    data.benchmarks = [{ id: "touch-result", date: now.toISOString(), count: 17 }];
    const raw = freeze(deriveProgression(data, drills, now));
    const before = JSON.stringify(raw);
    const es = presentProgression(raw, "es");
    for (const key of [
      "xp",
      "practiceXP",
      "testXP",
      "level",
      "levelStart",
      "levelEnd",
      "weekDays",
      "seasonDays",
    ] as const)
      assert.equal(es[key], raw[key]);
    assert.equal(es.xp, 19);
    assert.equal(es.events, raw.events);
    assert.equal(es.streak, raw.streak);
    assert.equal(JSON.stringify(raw), before);
    for (const list of ["badges", "challenges"] as const)
      raw[list].forEach((r, i) => {
        assert.notEqual(es[list][i].title, r.title);
        assert.notEqual(es[list][i].detail, r.detail);
        assert.equal(es[list][i].id, r.id);
      });
    raw.branches.forEach((b, i) => {
      assert.notEqual(es.branches[i].skill, b.skill);
      b.nodes.forEach((n, j) => {
        const view = es.branches[i].nodes[j];
        assert.notEqual(view.title, n.title);
        assert.notEqual(view.detail, n.detail);
        assert.equal(view.value, n.value);
        assert.equal(view.target, n.target);
      });
    });
    assert.equal(presentProgression(raw, "es"), es);
    assert.equal(presentProgression(raw, "en"), raw);
  }
});
test("rank tiers and complete authored PB messages translate without changing values or dates", () => {
  const raw = snapshot();
  for (const rank of [
    "Training veteran",
    "Committed player",
    "Routine builder",
    "Developing routine",
  ])
    assert.notEqual(presentProgression({ ...raw, rank }, "es").rank, rank);
  for (const name of [
    "Pace",
    "Shooting",
    "Passing",
    "Dribbling",
    "Defending",
    "Physical",
    "Touch-test",
  ]) {
    const pb = freeze({
      title: `${name} personal best`,
      detail:
        name === "Touch-test"
          ? "17 controlled touches in 30 seconds"
          : ["Pace", "Dribbling"].includes(name)
            ? "12.5 seconds · fixed-protocol test"
            : "17 count · fixed-protocol test",
      date: now.toISOString(),
    });
    const es = presentPersonalBest(pb, "es")!;
    assert.notEqual(es.title, pb.title);
    assert.notEqual(es.detail, pb.detail);
    assert.equal(es.date, pb.date);
    assert.equal(presentPersonalBest(pb, "en"), pb);
  }
  assert.equal(presentPersonalBest(null, "es"), null);
});
test("custom, changed and near-matching content stays verbatim", () => {
  const custom = freeze({
    title: "First whistle",
    detail: "My private practice note",
    id: "first",
  });
  assert.equal(presentProgressionEntity(custom, "es"), custom);
  const wrongID = {
    title: "First whistle",
    detail: "Complete your first timed drill",
    id: "private",
  };
  assert.equal(presentProgressionEntity(wrongID, "es"), wrongID);
  const wrongTarget = {
    title: "Begin",
    detail: "Complete 1 drill",
    value: 0,
    target: 99,
  };
  assert.equal(presentProgressionEntity(wrongTarget, "es"), wrongTarget);
  const customPB = {
    title: "Passing personal best",
    detail: "Private coach note",
    date: "2026-11-01",
  };
  assert.equal(presentPersonalBest(customPB, "es"), customPB);
  const raw = snapshot();
  const customRank = { ...raw, rank: "My custom rank" };
  assert.equal(presentProgression(customRank, "es").rank, customRank.rank);
});
