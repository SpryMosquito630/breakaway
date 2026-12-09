import test from "node:test";
import assert from "node:assert/strict";
import { assessmentProtocols, type AssessmentSkill } from "../src/domain/assessments";
import {
  presentAssessmentProtocol,
  progressText,
  progressSpanish,
  progressTemplates,
  progressTemplate,
  skillNames,
  skillShortNames,
} from "../src/i18n/progressCopy";
const slots = (value: string) =>
  [...value.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]).sort();
test("six Spanish protocol render copies preserve all scoring/measurement data and original English", () => {
  const original = JSON.stringify(assessmentProtocols);
  for (const key of Object.keys(assessmentProtocols) as AssessmentSkill[]) {
    const en = presentAssessmentProtocol(key, "en");
    const es = presentAssessmentProtocol(key, "es");
    assert.deepEqual(en, assessmentProtocols[key]);
    for (const field of ["measure", "target", "duration", "max"] as const)
      assert.equal(es[field], en[field]);
    for (const field of ["title", "setup", "cue", "count", "scoring", "proxy"] as const) {
      assert.ok(es[field].length > 0);
      assert.notEqual(es[field], en[field]);
    }
    assert.ok(skillNames[key]);
    assert.ok(skillShortNames[key]);
  }
  assert.equal(JSON.stringify(assessmentProtocols), original);
  assert.match(
    presentAssessmentProtocol("physical", "es").proxy,
    /no mide la forma física general/,
  );
  assert.match(presentAssessmentProtocol("pace", "es").proxy, /reacción/);
});
test("progress UI and placeholder catalogs keep English stable, preserve one-pass values and format Spanish decimals", () => {
  for (const key of Object.keys(progressSpanish) as (keyof typeof progressSpanish)[])
    assert.equal(progressText(key, "en"), key);
  for (const value of Object.values(progressTemplates)) {
    assert.deepEqual(slots(value.en), slots(value.es));
    assert.ok(value.es);
  }
  assert.equal(
    progressTemplate("savedOne", { count: 1 }, "es"),
    "1 prueba de toques guardada",
  );
  assert.equal(
    progressTemplate("savedMany", { count: 2 }, "es"),
    "2 pruebas de toques guardadas",
  );
  assert.equal(
    progressTemplate("close", { name: "{name}<private>" }, "es"),
    "Cerrar el historial de {name}<private>",
  );
  assert.match(progressTemplate("growth", { index: 12.5 }, "es"), /12,5/);
});
