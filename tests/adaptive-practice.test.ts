import test from "node:test";
import assert from "node:assert/strict";
import { adaptivePractice } from "../src/domain/adaptivePractice";
import { drills } from "../src/data/drills";
import { initialData } from "../src/domain/model";
import { addCoachDrillToPlan } from "../src/coachAi/planAction";
const now = new Date("2026-11-17T12:00:00Z");
const result = (id: string, value: number, date = "2026-11-16T12:00:00Z") => ({
  id,
  value,
  date,
  skill: "passing" as const,
  protocolVersion: 1 as const,
});
test("practice links require valid recent real tests and never infer from completions", () => {
  const data = initialData();
  assert.deepEqual(adaptivePractice(data, drills, now), []);
  for (const assessment of [
    result("old", 10, "2026-09-01T12:00:00Z"),
    result("future", 10, "2027-01-01T12:00:00Z"),
    result("invalid", 30),
    { ...result("version", 10), protocolVersion: 2 },
  ])
    assert.deepEqual(
      adaptivePractice({ ...data, assessments: [assessment as any] }, drills, now),
      [],
    );
});
test("latest comparable test raw values inform eligible existing options without modifying data", () => {
  const data = initialData();
  data.profile.gear = [];
  data.profile.space = "Small space";
  data.assessments = [result("first", 18, "2026-11-15T12:00:00Z"), result("latest", 12)];
  const before = JSON.stringify(data);
  const options = adaptivePractice(data, drills, now);
  assert.equal(options.length, 1);
  assert.equal(options[0].value, 12);
  assert.equal(options[0].previous, 18);
  assert.ok(options[0].drills.length > 0);
  assert.ok(options[0].drills.every((d) => !d.gear.length && d.space === "Small space"));
  assert.equal(JSON.stringify(data), before);
});
test("test values alone cannot promote difficulty or add workload; explicit add preserves the session time", () => {
  const data = initialData();
  const low = { ...data, assessments: [result("low", 0)] };
  const high = { ...data, assessments: [result("high", 20)] };
  assert.deepEqual(
    adaptivePractice(low, drills, now)[0].drills.map((d) => d.difficulty),
    adaptivePractice(high, drills, now)[0].drills.map((d) => d.difficulty),
  );
  const option = adaptivePractice(low, drills, now)[0];
  const changed = addCoachDrillToPlan(low, drills, option.drills[0].id, now);
  assert.equal(changed.data.profile.minutes, data.profile.minutes);
  assert.equal(changed.data.active, null);
});
