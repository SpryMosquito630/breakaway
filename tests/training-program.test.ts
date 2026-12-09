import test from "node:test";
import assert from "node:assert/strict";
import { drills } from "../src/data/drills";
import {
  initialData,
  recap,
  replaceActiveDrill,
  updateTrainingProfile,
  type AppData,
  type History,
} from "../src/domain/model";
import { restoreAppData } from "../src/domain/storage";
import { sessionForToday } from "../src/domain/sessionTime";
import { combinedCatalog, trainingPlanToday } from "../src/domain/training";
import {
  programCatalog,
  discardPausedTrainingProgram,
  programDrillIds,
  programProgress,
  programSchedule,
  programWeeks,
  programTagForToday,
  saveProgramCheckpoint,
  startTrainingProgram,
} from "../src/domain/trainingProgram";
import { planForDate } from "../src/domain/planning";
const day = (n: number) => new Date(2026, 10, 16 + n, 12);
const setup = () => startTrainingProgram(initialData(), day(0));
test("explicitly discarding a paused program preserves completed practice and rejects stale confirmations", () => {
  const data = saveProgramCheckpoint(setup(), 20, day(0));
  data.trainingProgram = { ...data.trainingProgram!, paused: true };
  data.history = [complete(data, 0, 0)];
  const expected = data.trainingProgram;
  const discarded = discardPausedTrainingProgram(data, expected);
  assert.equal(discarded.trainingProgram, undefined);
  assert.equal(discarded.history, data.history);
  assert.equal(discarded.profile, data.profile);
  assert.equal(discarded.plan, data.plan);
  assert.equal(
    data.trainingProgram,
    expected,
    "opening or cancelling the confirmation changes nothing",
  );
  const active = { ...data, active: sessionForToday(data, drills, day(0)) };
  assert.equal(discardPausedTrainingProgram(active, expected), active);
  for (const trainingProgram of [
    { ...expected, paused: undefined },
    { ...expected, id: "forward-4-week" as const },
    { ...expected, startedAt: day(1).toISOString() },
    { ...expected, baseline: { count: 21, recordedAt: day(0).toISOString() } },
    { ...expected, retest: { count: 25, recordedAt: day(2).toISOString() } },
  ]) {
    const changed = { ...data, trainingProgram };
    assert.equal(discardPausedTrainingProgram(changed, expected), changed);
  }
});
test("switching position pauses an incompatible program without losing checkpoints or tagging the new plan", () => {
  const data = saveProgramCheckpoint(setup(), 20, day(0));
  data.profile.position = "Midfielder";
  const updated = updateTrainingProfile(
    data,
    { ...data.profile, position: "Forward" },
    drills,
  );
  assert.deepEqual(updated.trainingProgram, { ...data.trainingProgram, paused: true });
  assert.equal(updated.history, data.history);
  assert.equal(programDrillIds(updated, drills, day(2)), undefined);
  assert.equal(programCatalog(updated, drills, day(2)), drills);
  assert.equal(programTagForToday(updated, day(2)), undefined);
  assert.equal(sessionForToday(updated, drills, day(2)).program, undefined);
  assert.deepEqual(
    trainingPlanToday(updated, drills, day(2)),
    planForDate(drills, updated.profile, [], day(2), false),
  );
  assert.equal(saveProgramCheckpoint(updated, 30, day(2)), updated);
  const restored = restoreAppData(JSON.stringify(updated), drills);
  assert.deepEqual(restored.trainingProgram, updated.trainingProgram);
  assert.equal(
    startTrainingProgram(restored, day(3)),
    restored,
    "incompatible position cannot silently resume",
  );
  const returned = updateTrainingProfile(
    restored,
    { ...restored.profile, position: "Midfielder" },
    drills,
  );
  const resumed = startTrainingProgram(returned, day(3));
  assert.deepEqual(
    resumed.trainingProgram,
    data.trainingProgram,
    "resume preserves original attempt and starting check",
  );
  assert.ok(programDrillIds(resumed, drills, day(3)));
});
function complete(data: AppData, week: number, offset: number): History {
  const now = day(offset);
  const session = sessionForToday(data, drills, now);
  return {
    id: `${week}-${offset}`,
    date: now.toISOString(),
    seconds: session.duration * 3,
    done: 3,
    skipped: 0,
    total: 3,
    completed: true,
    program: {
      id: data.trainingProgram!.id,
      startedAt: data.trainingProgram!.startedAt,
      week,
    },
    drills: session.ids.map((id) => ({
      id,
      status: "done",
      version: 4,
      difficulty: 1,
      seconds: session.duration,
    })),
  };
}
test("weekly unlock needs distinct completed days, elapsed weeks and a starting checkpoint", () => {
  let data = setup();
  data.history = [complete(data, 0, 0), complete(data, 0, 2)];
  assert.equal(programProgress(data, day(7))!.week, 0);
  data = saveProgramCheckpoint(data, 20, day(3));
  assert.equal(programProgress(data, day(6))!.week, 0);
  assert.equal(programProgress(data, day(7))!.week, 1);
  data.history = [complete(data, 0, 0), { ...complete(data, 0, 0), id: "repeat" }];
  assert.equal(programProgress(data, day(7))!.week, 0);
  data.history.push({ ...complete(data, 0, 2), completed: false });
  data.history.push({ ...complete(data, 0, 2), program: undefined });
  data.history.push(complete(data, 0, 9));
  assert.equal(programProgress(data, day(7))!.week, 0);
});
test("all four weeks lead to a separate retest, never a fabricated skill score", () => {
  let data = saveProgramCheckpoint(setup(), 20, day(0));
  for (let week = 0; week < 4; week++) {
    assert.equal(programProgress(data, day(week * 7))!.week, week);
    data.history.push(complete(data, week, week * 7), complete(data, week, week * 7 + 2));
  }
  assert.equal(programProgress(data, day(23))!.readyForRetest, true);
  assert.equal(programProgress(data, day(23))!.complete, false);
  data = saveProgramCheckpoint(data, 18, day(23));
  assert.equal(programProgress(data, day(23))!.complete, true);
  assert.deepEqual(data.assessments, undefined);
  assert.equal(
    data.trainingProgram!.retest!.count - data.trainingProgram!.baseline!.count,
    -2,
  );
});
test("each authored stage has three eligible distinct tasks with all, partial or no equipment", () => {
  for (const gear of [
    [],
    ["wall"],
    ["markers"],
    ["partner"],
    ["wall", "markers", "partner"],
  ]) {
    for (const space of ["Small space", "Open space"]) {
      let data = saveProgramCheckpoint(setup(), 20, day(0));
      data.profile = { ...data.profile, gear, space };
      for (let week = 0; week < 4; week++) {
        const ids = programDrillIds(data, drills, day(week * 7))!;
        assert.equal(ids.length, 3);
        assert.equal(new Set(ids).size, 3);
        for (const id of ids) {
          const drill = drills.find((d) => d.id === id)!;
          assert.ok(drill.gear.every((g) => gear.includes(g)));
          assert.ok(space === "Open space" || drill.space === "Small space");
        }
        const catalog = programCatalog(data, drills, day(week * 7));
        const active = sessionForToday(data, catalog, day(week * 7));
        assert.match(
          active.snapshots![ids[0]].steps!.at(-1)!,
          new RegExp(`Program week ${week + 1}`),
        );
        data.history.push(
          complete(data, week, week * 7),
          complete(data, week, week * 7 + 2),
        );
      }
    }
  }
  assert.equal(new Set(programWeeks.map((w) => w.rule)).size, 4);
});
test("selection, manual overrides and optional sessions preserve existing settings and workload", () => {
  const before = initialData();
  before.plan = ["sole", "push"];
  before.planCustomized = true;
  const data = startTrainingProgram(before, day(0));
  assert.equal(data.profile, before.profile);
  assert.deepEqual(trainingPlanToday(data, drills, day(0)), before.plan);
  assert.equal(sessionForToday(data, drills, day(0)).program, undefined);
  const generated = { ...data, planCustomized: false };
  for (const offset of [0, 2, 4])
    assert.ok(sessionForToday(generated, drills, day(offset)).program);
  assert.equal(sessionForToday(generated, drills, day(1)).program, undefined);
  const match = {
    ...generated,
    trainingPreferences: { weeklyTarget: 3, matchDays: ["Mon"] },
  };
  assert.deepEqual(programSchedule(match), ["Wed", "Fri"]);
  assert.equal(sessionForToday(match, drills, day(0)).program, undefined);
  assert.equal(sessionForToday(match, drills, day(0)).duration, 160);
  const low = {
    ...generated,
    dailyReadiness: { date: "2026-11-16", energy: "Low" as const, gear: [] },
  };
  assert.equal(sessionForToday(low, drills, day(0)).program, undefined);
  assert.equal(sessionForToday(low, drills, day(0)).duration, 160);
  assert.equal(sessionForToday(generated, drills, day(0)).duration, 260);
});
test("program, checkpoint and frozen session tags survive restart; new attempts cannot inherit progress", () => {
  let data = saveProgramCheckpoint(setup(), 20, day(0));
  data.history.push(complete(data, 0, 0), complete(data, 0, 2));
  data.active = sessionForToday(data, drills, day(7));
  const frozen = structuredClone(data.active.snapshots);
  const catalog = combinedCatalog(drills, data);
  const restored = restoreAppData(JSON.stringify(data), catalog, day(7).getTime())!;
  assert.deepEqual(restored.trainingProgram, data.trainingProgram);
  assert.equal(restored.active!.program!.week, 1);
  assert.deepEqual({ ...restored.active!.snapshots }, frozen);
  assert.deepEqual(
    recap(restored.active!, day(7).getTime()).program,
    data.active.program,
  );
  assert.equal(startTrainingProgram(restored, day(8)), restored);
  data = startTrainingProgram({ ...restored, active: null }, day(8));
  assert.equal(data.history.length, 2);
  assert.equal(programProgress(data, day(20))!.counts[0], 0);
  assert.equal(data.trainingProgram!.baseline, undefined);
});
test("legacy saves and malformed optional program data retain valid practice history", () => {
  const legacy = initialData();
  const catalog = combinedCatalog(drills, legacy);
  const restored = restoreAppData(
    JSON.stringify({ ...legacy, trainingProgram: { id: "other", startedAt: "bad" } }),
    catalog,
  )!;
  assert.equal(restored.trainingProgram, undefined);
  assert.deepEqual(restored.history, []);
  let data = setup();
  data.history = [{ ...complete(data, 0, 0), program: { id: "bad" } as any }];
  data = restoreAppData(JSON.stringify(data), catalog)!;
  assert.equal(data.history.length, 1);
  assert.equal(data.history[0].program, undefined);
  assert.equal(saveProgramCheckpoint(data, -1), data);
  assert.equal(saveProgramCheckpoint(data, 1.5), data);
});

test("all five programs keep distinct eligible sessions across every stage and setup", async () => {
  const { trainingPrograms } = await import("../src/domain/trainingProgram");
  const { allowed } = await import("../src/domain/model");
  const catalog = combinedCatalog(drills, initialData());
  assert.equal(catalog.length, 100);
  assert.equal(trainingPrograms.length, 5);
  for (const program of trainingPrograms) {
    assert.equal(program.weeks.length, 4);
    assert.equal(new Set(program.weeks.map((week) => week.rule)).size, 4);
    for (const gear of [
      [],
      ["wall"],
      ["markers"],
      ["partner"],
      ["wall", "markers", "partner"],
    ]) {
      for (const space of ["Small space", "Open space"]) {
        let data = startTrainingProgram(initialData(), day(0), program.id);
        data.profile = { ...data.profile, gear, space };
        data = saveProgramCheckpoint(data, 12, day(0));
        for (let week = 0; week < 4; week++) {
          const now = day(week * 7);
          const ids = programDrillIds(data, catalog, now)!;
          assert.equal(ids.length, 3, `${program.id} week ${week}: ${gear}/${space}`);
          assert.equal(new Set(ids).size, 3);
          assert.ok(
            ids.every((id) =>
              allowed(
                catalog.find((d) => d.id === id)!,
                data.profile,
              ),
            ),
          );
          const session = sessionForToday(data, catalog, now);
          assert.equal(session.program!.id, program.id);
          const restored = restoreAppData(
            JSON.stringify({ ...data, active: session }),
            catalog,
            now.getTime(),
          )!;
          assert.equal(restored.trainingProgram!.id, program.id);
          assert.equal(restored.active!.program!.id, program.id);
          const authored = programCatalog(data, catalog, now);
          const untouched = catalog.find((d) => !ids.includes(d.id))!;
          assert.equal(
            authored.find((d) => d.id === untouched.id),
            untouched,
          );
          data.history.push(
            complete(data, week, week * 7),
            complete(data, week, week * 7 + 2),
          );
        }
      }
    }
  }
});

test("all thirty drills have concrete distinct movement stages without increasing session time", () => {
  const catalog = combinedCatalog(drills, initialData());
  for (const drill of catalog) {
    assert.equal(drill.variants?.length, 3, drill.id);
    const tasks = drill.variants!.map((variant) => variant.steps.at(-1));
    assert.equal(new Set(tasks).size, 3, drill.id);
    assert.ok(
      tasks.every((task) => task && !task.startsWith("Go slowly and watch")),
      drill.id,
    );
  }
});
