import test from "node:test";
import { offlineStatus, offlineText } from "../src/i18n/offlineText";
import { drills } from "../src/data/drills";
import assert from "node:assert/strict";
import { initialData } from "../src/domain/model";
import {
  combinedCatalog,
  trainingAdaptation,
  weeklyReview,
} from "../src/domain/training";
import {
  programCatalog,
  programProgress,
  programSchedule,
  programWeekSetup,
  startTrainingProgram,
  trainingPrograms,
} from "../src/domain/trainingProgram";
import {
  presentProgram,
  presentProgramRuleLine,
  programName,
} from "../src/i18n/presentProgram";
import { programContentEs } from "../src/i18n/programContent.es";
import {
  presentTrainingAdaptation,
  presentWeeklyReview,
} from "../src/i18n/presentTraining";
import { programCopyEs } from "../src/i18n/programText";

const now = new Date(2026, 10, 17, 12);
test("all five authored programs and twenty weeks have Spanish copy without changing curriculum", () => {
  const before = JSON.stringify(trainingPrograms);
  assert.deepEqual(
    Object.keys(programContentEs).sort(),
    trainingPrograms.map((p) => p.id).sort(),
  );
  for (const original of trainingPrograms) {
    assert.equal(presentProgram(original, "en"), original);
    const spanish = presentProgram(original, "es");
    assert.equal(spanish.id, original.id);
    assert.notEqual(spanish.name, original.name);
    assert.notEqual(spanish.description, original.description);
    assert.equal(spanish.weeks.length, 4);
    spanish.weeks.forEach((week, index) => {
      assert.deepEqual(week.ids, original.weeks[index].ids);
      for (const field of ["title", "goal", "rule"] as const)
        assert.notEqual(week[field], original.weeks[index][field]);
      assert.equal(
        presentProgramRuleLine(
          `Program week ${index + 1}: ${original.weeks[index].rule}`,
          "es",
        ),
        `Semana ${index + 1} del programa: ${week.rule}`,
      );
    });
    assert.equal(programName(original.id, "es"), spanish.name);
  }
  assert.equal(JSON.stringify(trainingPrograms), before);
});
test("edited authored fields and unrecognized guidance remain verbatim", () => {
  const original = trainingPrograms[0];
  const edited = {
    ...original,
    name: "My custom program",
    description: "My notes",
    weeks: original.weeks.map((w) => ({
      ...w,
      title: "My week",
      goal: "My goal",
      rule: "My rule",
    })),
  };
  assert.deepEqual(presentProgram(edited, "es"), edited);
  const changedCurriculum = {
    ...original,
    weeks: original.weeks.map((w) => ({ ...w, ids: ["custom-id"] })),
  };
  assert.deepEqual(
    presentProgram(changedCurriculum, "es").weeks,
    changedCurriculum.weeks,
  );
  assert.equal(
    presentProgramRuleLine("Program week 1: My personal comment", "es"),
    "Program week 1: My personal comment",
  );
});
test("rendering programs leaves schedules, counts, setup alternatives, numeric time and plans unchanged", () => {
  for (const program of trainingPrograms) {
    const data = startTrainingProgram(initialData(), now, program.id);
    data.profile.days = ["Mon", "Wed", "Fri"];
    data.profile.minutes = 20;
    const catalog = combinedCatalog(drills, data);
    const before = JSON.stringify(data);
    const schedule = programSchedule(data),
      progress = programProgress(data, now);
    const setup = program.weeks.map((_, index) =>
      programWeekSetup(data, catalog, index, now),
    );
    const runtime = programCatalog(data, catalog, now);
    presentProgram(program, "es");
    runtime.forEach((d) => d.steps.forEach((step) => presentProgramRuleLine(step, "es")));
    assert.deepEqual(programSchedule(data), schedule);
    assert.deepEqual(programProgress(data, now), progress);
    assert.deepEqual(
      program.weeks.map((_, index) => programWeekSetup(data, catalog, index, now)),
      setup,
    );
    assert.equal(JSON.stringify(data), before);
    assert.equal(data.profile.minutes, 20);
  }
});
test("review and adaptation translate domain reasons and retain numeric results and saved user copy", () => {
  const data = initialData();

  const before = JSON.stringify(data);
  const english = weeklyReview(data, now),
    spanish = presentWeeklyReview(data, "es", now);
  assert.deepEqual({ ...spanish, message: english.message }, english);
  assert.notEqual(spanish.message, english.message);
  assert.equal(presentTrainingAdaptation(data, "en", now), trainingAdaptation(data, now));
  assert.notEqual(
    presentTrainingAdaptation(data, "es", now),
    trainingAdaptation(data, now),
  );
  assert.equal(JSON.stringify(data), before);
  for (const [key, value] of Object.entries(programCopyEs))
    assert.ok(key && value && key !== value);
});

test("offline export status uses authored Spanish results and preserves actionable known errors", () => {
  const suffix = " Try the export again when ready.";
  const source = "A bundled file has the wrong size. Reload the app, then retry.";
  assert.equal(offlineStatus(source + suffix, "en", true), source + suffix);
  assert.equal(
    offlineStatus(source + suffix, "es", true),
    "Un archivo incluido tiene un tamaño incorrecto. Recarga la app y reinténtalo. Reintenta la exportación cuando estés listo.",
  );
  assert.equal(offlineStatus("Package cancelled.", "es"), "Paquete cancelado.");
  assert.equal(
    offlineStatus("Unrecognized platform error", "es", true),
    "No se ha podido exportar el paquete. Inténtalo de nuevo.",
  );
  assert.equal(
    offlineStatus(
      "ZIP download requested. Your browser manages the downloaded copy.",
      "es",
    ),
    "Se ha solicitado la descarga del ZIP. Tu navegador gestiona la copia descargada.",
  );
  assert.equal(
    offlineText("The exported program and player are in English.", "es"),
    "El programa y el reproductor exportados están en inglés.",
  );
});
