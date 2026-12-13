import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clipLimits } from "../src/coachAi/clipValidation";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachSpanish,
  analysisCoachTemplates,
  analysisCoachFormat,
  type AnalysisCoachKey,
  type AnalysisCoachTemplateKey,
} from "../src/i18n/analysisCoachCopy";

test("pre-picker requirements show the active validation limits in English and Spanish", () => {
  for (const hosted of [true, false]) {
    const limits = clipLimits(hosted);
    assert.equal(
      analysisCoachFormat("One shot · up to {0}s", "en", limits.maxDurationSeconds),
      "One shot · up to 30s",
    );
    assert.equal(
      analysisCoachFormat("One shot · up to {0}s", "es", limits.maxDurationSeconds),
      "Un tiro · hasta 30 s",
    );
    assert.equal(
      analysisCoachFormat("Up to {0} MB", "en", limits.maxMegabytes),
      hosted ? "Up to 25 MB" : "Up to 50 MB",
    );
    assert.equal(
      analysisCoachFormat("Up to {0} MB", "es", limits.maxMegabytes),
      hosted ? "Hasta 25 MB" : "Hasta 50 MB",
    );
  }
});

test("Coach and Analyze authored catalog preserves English and supplies Spanish", () => {
  for (const [key, spanish] of Object.entries(analysisCoachSpanish)) {
    assert.equal(analysisCoachText(key as AnalysisCoachKey, "en"), key);
    assert.ok(spanish.trim().length > 0, key);
    assert.equal(analysisCoachText(key as AnalysisCoachKey, "es"), spanish);
  }
  assert.equal(analysisCoachText("Upload video", "es"), "Subir vídeo");
  assert.equal(analysisCoachText("Ask the offline guide…", "es"), "Pregunta a la guía…");
});

test("Coach and Analyze templates retain placeholders and treat values literally", () => {
  const placeholders = (value: string) =>
    [...value.matchAll(/\{\d+\}/g)].map((match) => match[0]).sort();
  for (const [english, spanish] of Object.entries(analysisCoachTemplates)) {
    assert.deepEqual(placeholders(spanish), placeholders(english), english);
    const key = english as AnalysisCoachTemplateKey;
    const values = ["USER_α {1} $&", "SECOND_β", 321, "FOUR", "FIVE"];
    assert.equal(
      analysisCoachFormat(key, "en", ...values),
      english.replace(/\{(\d+)\}/g, (_, index: string) => String(values[Number(index)])),
    );
  }
  assert.equal(
    analysisCoachFormat("Retry question: {0}", "es", "My own question {1} $&"),
    "Reintentar pregunta: My own question {1} $&",
  );
  assert.equal(
    analysisCoachStatus("Unrecognized diagnostic α", "es"),
    "Unrecognized diagnostic α",
  );
});

test("Coach and Analyze private content remains outside presentation translation", () => {
  const coach = readFileSync("src/screens/Coach.tsx", "utf8");
  const technique = readFileSync("src/components/ShotTechnique.tsx", "utf8");
  const library = readFileSync("src/components/ShotReplayLibrary.tsx", "utf8");
  for (const expression of ["{turn.question}", "{turn.answer.reply}"])
    assert.ok(coach.includes(expression), expression);
  for (const expression of [
    "{review.summary}",
    "{c.reason}",
    "{review.improvement.text}",
    "{review.limitations}",
  ])
    assert.ok(technique.includes(expression), expression);
  for (const expression of ["{record.title}", "value={title}", "value={tags}"])
    assert.ok(library.includes(expression), expression);
  assert.ok(!coach.includes("autoTranslateText"));
  assert.ok(!technique.includes("autoTranslateText"));
});

test("Generated status copy preserves values and English diagnostics", () => {
  const sharing =
    "Sharing 3 of 12 compatible drills. Full instructions stay on this device.";
  assert.equal(analysisCoachStatus(sharing, "en"), sharing);
  assert.equal(
    analysisCoachStatus(sharing, "es"),
    "Se comparten 3 de 12 ejercicios compatibles. Las instrucciones completas se quedan en este dispositivo.",
  );
  const dimensions =
    "This video is 5000 × 3000 pixels. Export at 1080p or lower, then choose it again for analysis.";
  assert.equal(analysisCoachStatus(dimensions, "en"), dimensions);
  assert.equal(
    analysisCoachStatus(dimensions, "es"),
    "Este vídeo tiene 5000 × 3000 píxeles. Expórtalo a 1080p o menos y vuelve a elegirlo para analizarlo.",
  );
});
