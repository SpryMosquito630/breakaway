import test from "node:test";
import assert from "node:assert/strict";
import { initialData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { trainingPlanToday } from "../src/domain/training";
import {
  savedCoachContext,
  coachQuestionSuggestions,
  coachDrillFollowup,
} from "../src/coachAi/savedContext";
import { coachContextWithCoverage } from "../src/coachAi/recommendations";
import {
  COACH_CONTEXT_CHARACTERS,
  pythonContextCharacters,
} from "../src/coachAi/contextBudget";
import { buildCoachRequest, utf8Bytes } from "../src/coachAi/memory";

const now = new Date("2026-11-16T12:00:00Z");
const session = (index: number) => ({
  id: `s${index}`,
  date: `2026-11-${String(index + 1).padStart(2, "0")}T09:00:00Z`,
  seconds: 300,
  done: 1,
  total: 3,
  skipped: 2,
  completed: true,
  effort: "private note",
});

test("saved training is absent by default and explicit sharing only projects factual fields", () => {
  const data = initialData();
  (data.profile as any).name = "private nickname";
  data.history = [session(1)];
  data.assessments = [
    {
      id: "private id",
      date: "2026-11-03T09:00:00Z",
      skill: "passing",
      protocolVersion: 1,
      value: 7,
    },
  ];
  data.onboardingAnswers = { privateNote: "private reflection" } as any;
  const privateContext = coachContextWithCoverage(data, drills).context;
  assert.equal(privateContext.sessionHistory, undefined);
  assert.equal(privateContext.currentPlan, undefined);
  assert.equal(privateContext.selfReportedTests, undefined);
  const shared = savedCoachContext(data, drills, now);
  assert.deepEqual(
    shared.currentPlan.map((row) => row.id),
    trainingPlanToday(data, drills, now),
  );
  assert.deepEqual(shared.sessionHistory, [
    { date: "2026-11-02", seconds: 300, done: 1, total: 3, completed: true },
  ]);
  assert.deepEqual(shared.selfReportedTests, [
    {
      date: "2026-11-03",
      skill: "passing",
      value: 7,
      title: "20-pass gate test",
      measure: "count",
    },
  ]);
  assert.doesNotMatch(JSON.stringify(shared), /private/);
});

test("saved context omits future, invalid and unsupported records and caps complete rows", () => {
  const data = initialData();
  data.history = Array.from({ length: 15 }, (_, index) => session(index));
  data.history.push(
    { ...session(15), date: "2099-01-01T00:00:00Z" },
    { ...session(1), seconds: NaN },
    { ...session(1), done: 4 },
  );
  data.assessments = Array.from({ length: 15 }, (_, index) => ({
    id: `a${index}`,
    date: session(index).date,
    skill: "passing",
    protocolVersion: 1,
    value: index,
  }));
  data.assessments.push(
    { ...data.assessments[0], value: 100 },
    { ...data.assessments[0], skill: "invented" as any },
  );
  const shared = savedCoachContext(data, drills, now);
  assert.equal(shared.sessionHistory.length, 8);
  assert.equal(shared.selfReportedTests.length, 12);
  assert.equal(shared.sessionHistory[0].date, "2026-11-08");
  assert.ok(shared.selfReportedTests.every((row) => row.value <= 20));
});

test("opted-in payload stays inside context and whole-request transport budgets", () => {
  const data = initialData();
  data.history = Array.from({ length: 15 }, (_, index) => session(index));
  const context = coachContextWithCoverage(data, drills, true).context;
  assert.ok(context.sessionHistory!.length > 0);
  assert.ok(pythonContextCharacters(context) <= COACH_CONTEXT_CHARACTERS);
  const request = buildCoachRequest({
    turns: [],
    scope: "fixture",
    provider: "gemini",
    currentId: null,
    message: "界".repeat(1500),
    context,
    memoryAvailable: true,
  });
  assert.ok(utf8Bytes(JSON.stringify(request)) <= 24000);
});

test("local prompts reflect saved practice without offering retired skill tests", () => {
  const data = initialData();
  assert.match(coachQuestionSuggestions(data, drills)[1], /routine/);
  assert.equal(coachQuestionSuggestions(data, drills).length, 2);
  data.history = [session(1)];
  data.assessments = [
    {
      id: "a",
      date: "2026-11-03T09:00:00Z",
      skill: "passing",
      protocolVersion: 1,
      value: 7,
    },
  ];
  assert.match(coachQuestionSuggestions(data, drills)[1], /saved practice/);
  assert.equal(coachQuestionSuggestions(data, drills).length, 2);
  assert.doesNotMatch(coachQuestionSuggestions(data, drills).join(" "), /test/i);
});

test("follow-up uses a real recommended catalog drill, never a fabricated skill observation", () => {
  assert.equal(coachDrillFollowup(["missing"], drills), null);
  assert.equal(
    coachDrillFollowup(["sole"], drills),
    "What should I focus on during Sole rolls?",
  );
});
