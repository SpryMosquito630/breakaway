import assert from "node:assert/strict";
import test from "node:test";
import {
  advance,
  initialData,
  makeSession,
  replaceActiveDrill,
  type Active,
  type AppData,
  type DrillResult,
  type History,
} from "../src/domain/model";
import {
  programLessonProgress,
  trainingChecklist,
} from "../src/domain/trainingChecklist";
import {
  saveProgramCheckpoint,
  startTrainingProgram,
} from "../src/domain/trainingProgram";

const day = (offset = 0) => new Date(2026, 10, 16 + offset, 12);
const ids = ["inside", "weak", "pass-angle"];
const result = (id: string, status: DrillResult["status"] = "done"): DrillResult => ({
  id,
  status,
  seconds: status === "skipped" ? 0 : 20,
  version: 1,
  difficulty: 1,
});
const history = (
  date = day(),
  statuses: DrillResult["status"][] = ["done", "done", "done"],
): History => ({
  id: date.toISOString(),
  date: date.toISOString(),
  done: statuses.filter((status) => status === "done").length,
  skipped: statuses.filter((status) => status === "skipped").length,
  total: ids.length,
  seconds: 60,
  completed: statuses.every((status) => status === "done"),
  drills: ids.map((id, index) => result(id, statuses[index])),
});

test("fresh checklist identifies one next drill without mutating its inputs", () => {
  const data = initialData();
  const before = JSON.stringify(data);
  const checklist = trainingChecklist(data, ids, day());
  assert.deepEqual(
    checklist.rows.map((row) => row.status),
    ["next", "upcoming", "upcoming"],
  );
  assert.equal(checklist.nextIndex, 0);
  assert.equal(checklist.completed, 0);
  assert.equal(checklist.total, 3);
  assert.equal(JSON.stringify(data), before);
  assert.equal(trainingChecklist(data, [], day()).nextIndex, undefined);
});

test("active sessions retain frozen ids and credit recorded training", () => {
  const data = initialData();
  data.active = {
    ...makeSession(ids, 10, day().getTime()),
    index: 2,
    done: 99,
    results: [result(ids[0], "partial"), result(ids[1], "skipped")],
    blockElapsed: 8,
  };
  const checklist = trainingChecklist(data, ["different"], day());
  assert.deepEqual(
    checklist.rows.map((row) => row.id),
    ids,
  );
  assert.deepEqual(
    checklist.rows.map((row) => row.status),
    ["done", "skipped", "next"],
  );
  assert.equal(checklist.rows[2].seconds, 8);
  assert.equal(checklist.completed, 1);
  assert.equal(checklist.nextIndex, 2);
});

test("a finished current timer remains actionable until explicitly advanced", () => {
  const data = initialData();
  data.active = {
    ...makeSession(ids, 10, day().getTime()),
    phase: "timer",
    remaining: 0,
    blockElapsed: 160,
    elapsed: 160,
  };
  assert.equal(trainingChecklist(data, ids, day()).completed, 1);
  assert.equal(trainingChecklist(data, ids, day()).rows[0].status, "done");
  assert.equal(trainingChecklist(data, ids, day()).nextIndex, 0);
  data.active = advance(data.active, false, day().getTime());
  assert.equal(trainingChecklist(data, ids, day()).completed, 1);
  assert.equal(trainingChecklist(data, ids, day()).rows[0].status, "done");
});

test("replacement partials cannot credit another frozen drill", () => {
  const data = initialData();
  let active: Active = {
    ...makeSession(ids, 10, day().getTime()),
    blockElapsed: 15,
    elapsed: 15,
  };
  active = replaceActiveDrill(active, 0, "turn", undefined, day().getTime());
  data.active = advance(
    { ...active, remaining: 0, blockElapsed: 160, elapsed: 175 },
    false,
    day().getTime(),
  );
  const checklist = trainingChecklist(data, ids, day());
  assert.equal(checklist.rows[0].id, "turn");
  assert.equal(checklist.rows[0].status, "done");
  assert.equal(checklist.rows[1].status, "next");
  assert.equal(checklist.completed, 1);
});

test("running elapsed time is projected without mutating the saved timer", () => {
  const data = initialData();
  data.active = {
    ...makeSession(ids, 10, day().getTime()),
    running: true,
    blockElapsed: 4,
  };
  const before = JSON.stringify(data.active);
  assert.equal(
    trainingChecklist(data, ids, new Date(day().getTime() + 5000)).rows[0].seconds,
    9,
  );
  assert.equal(JSON.stringify(data.active), before);
});

test("the newest same-day history supplies recorded checklist evidence", () => {
  const data = initialData();
  const earlier = history(new Date(day().getTime() - 2000));
  const latest = history(new Date(day().getTime() - 1000), [
    "done",
    "partial",
    "skipped",
  ]);
  data.history = [latest, earlier];
  const checklist = trainingChecklist(data, ids, day());
  assert.equal(checklist.history, latest);
  assert.deepEqual(
    checklist.rows.map((row) => row.status),
    ["done", "done", "skipped"],
  );
  assert.equal(checklist.completed, 2);
  assert.equal(checklist.nextIndex, undefined);
});

test("saved results survive a regenerated plan while invalid dates never supply credit", () => {
  const saved = history();
  const checklist = trainingChecklist(
    { ...initialData(), history: [saved] },
    ["different"],
    day(),
  );
  assert.equal(checklist.history, saved);
  assert.equal(checklist.completed, 3);
  assert.equal(checklist.total, 3);
  assert.deepEqual(
    checklist.rows.map((row) => row.id),
    ids,
  );
  assert.equal(checklist.nextIndex, undefined);
  for (const entry of [
    history(day(-1)),
    history(day(1)),
    { ...history(), date: "invalid" },
    { ...history(), drills: undefined },
  ]) {
    const fresh = trainingChecklist({ ...initialData(), history: [entry] }, ids, day());
    assert.equal(fresh.history, undefined);
    assert.equal(fresh.completed, 0);
    assert.equal(fresh.nextIndex, 0);
  }
});

test("legacy saved training gets credit while retaining the assigned total", () => {
  const saved = {
    ...history(),
    done: 99,
    completed: false,
    drills: [result(ids[0]), result(ids[1], "partial")],
  };
  const checklist = trainingChecklist(
    { ...initialData(), history: [saved] },
    ["different"],
    day(),
  );
  assert.equal(checklist.completed, 2);
  assert.equal(checklist.total, 3);
  assert.deepEqual(
    checklist.rows.map((row) => row.status),
    ["done", "done"],
  );
  assert.equal(checklist.nextIndex, undefined);
});

test("a completed set earns drill credit even when later work is omitted", () => {
  const data = initialData();
  data.active = {
    ...makeSession(ids, 10, day().getTime()),
    phase: "timer",
    remaining: 30,
    blockElapsed: 20,
    setClock: { work: [20, 20], index: 0, phase: "rest", remaining: 10 },
  };
  assert.equal(trainingChecklist(data, ids, day()).completed, 1);
  data.active = { ...data.active, remaining: 0, skippedWork: [20, 0] };
  assert.equal(trainingChecklist(data, ids, day()).completed, 1);
});

function program() {
  return saveProgramCheckpoint(startTrainingProgram(initialData(), day()), 20, day());
}
function qualifying(data: AppData, week: number, offset: number) {
  return {
    ...history(day(offset)),
    program: {
      id: data.trainingProgram!.id,
      startedAt: data.trainingProgram!.startedAt,
      week,
    },
  };
}

test("eight lesson slots use distinct qualifying days, with two lessons per stage", () => {
  const data = program();
  data.history = [qualifying(data, 0, 0), qualifying(data, 0, 0), qualifying(data, 0, 2)];
  const lessons = programLessonProgress(data, day(7));
  assert.equal(lessons.length, 8);
  assert.deepEqual(
    lessons.map((lesson) => lesson.week),
    [0, 0, 1, 1, 2, 2, 3, 3],
  );
  assert.deepEqual(
    lessons.map((lesson) => lesson.index),
    [0, 1, 2, 3, 4, 5, 6, 7],
  );
  assert.deepEqual(
    lessons.map((lesson) => lesson.status),
    [
      "done",
      "done",
      "current",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ],
  );
});

test("calendar gates prevent selecting the next stage early and counts cap at two", () => {
  const data = program();
  data.history = [0, 1, 2].map((offset) => qualifying(data, 0, offset));
  assert.deepEqual(
    programLessonProgress(data, day(6)).map((lesson) => lesson.status),
    [
      "done",
      "done",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ],
  );
});

test("unstarted, paused and custom programs never expose a current lesson", () => {
  const noBaseline = startTrainingProgram(initialData(), day());
  const paused = program();
  paused.trainingProgram!.paused = true;
  const custom = { ...program(), planCustomized: true };
  for (const data of [initialData(), paused, custom]) {
    assert.equal(
      programLessonProgress(data, day(28)).some((lesson) => lesson.status === "current"),
      false,
    );
  }
  paused.history = [qualifying(paused, 0, 0)];
  assert.equal(programLessonProgress(paused, day(7))[0].status, "done");
  assert.equal(programLessonProgress(noBaseline, day(7))[0].status, "current");
  noBaseline.history = [qualifying(noBaseline, 0, 0), qualifying(noBaseline, 0, 1)];
  assert.equal(
    programLessonProgress(noBaseline, day(7)).some(
      (lesson) => lesson.status === "current",
    ),
    false,
    "the missing baseline prevents advancement to the next stage",
  );
});

test("legacy recorded training becomes lesson credit and reading never changes enrollment", () => {
  const data = program();
  data.history = [
    { ...qualifying(data, 0, 0), completed: false },
    { ...qualifying(data, 0, 1), drills: ids.map((id) => result(id, "partial")) },
  ];
  const before = JSON.stringify(data);
  assert.equal(programLessonProgress(data, day(7))[0].status, "done");
  assert.equal(
    programLessonProgress(data, day(7)).filter((lesson) => lesson.status === "done")
      .length,
    1,
  );
  assert.equal(JSON.stringify(data), before);
});

test("a zero-time setup snapshot has no completion credit", () => {
  const data = {
    ...initialData(),
    active: { ...makeSession(ids, 10, day().getTime()), remaining: 0 },
  };
  assert.equal(trainingChecklist(data, ids, day()).completed, 0);
});

test("a later optional partial cannot replace today's completed program-run evidence", () => {
  const data = program();
  const completed = qualifying(data, 0, 0);
  const optional = {
    ...history(new Date(day().getTime() + 1000)),
    id: "optional",
    done: 0,
    total: 1,
    completed: false,
    drills: [result("sole", "partial")],
  };
  data.history = [completed, optional];
  const checklist = trainingChecklist(
    data,
    ["new-week-drill"],
    new Date(day().getTime() + 2000),
  );
  assert.equal(checklist.history, completed);
  assert.equal(checklist.completed, 3);
  assert.equal(checklist.total, 3);
  data.history.push({
    ...optional,
    id: "previous-enrollment",
    program: { ...completed.program!, startedAt: day(-7).toISOString() },
  });
  assert.equal(
    trainingChecklist(data, [], new Date(day().getTime() + 2000)).history,
    completed,
  );
});
