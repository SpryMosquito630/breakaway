import test from "node:test";
import assert from "node:assert/strict";
import {
  catalogs,
  focusLabels,
  formatDate,
  formatNumber,
  formatUnit,
  message,
  plural,
} from "../src/i18n/catalog";
test("initial English/Spanish presentation catalogs have exact nonempty key parity and legacy focus IDs", () => {
  assert.deepEqual(Object.keys(catalogs.en).sort(), Object.keys(catalogs.es).sort());
  assert.ok(Object.values(catalogs.es).every((value) => value.trim().length));
  assert.equal(message("offline.title", "es"), "Biblioteca sin conexión");
  assert.equal(focusLabels["Ball control"].es, "Control del balón");
});
test("plural, date, decimal and unit formatting use the requested locale", () => {
  assert.equal(plural(1, { one: "vídeo", other: "vídeos" }, "es"), "vídeo");
  assert.equal(plural(0, { one: "vídeo", other: "vídeos" }, "es"), "vídeos");
  assert.equal(plural(1.5, { one: "video", other: "videos" }, "en"), "videos");
  assert.equal(formatNumber(12.5, "es"), "12,5");
  assert.equal(formatNumber(12.5, "en"), "12.5");
  assert.match(formatUnit(1.5, "meter", "es"), /1,5/);
  const date = new Date("2026-11-16T12:00:00Z");
  assert.equal(
    formatDate(date, "es", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }),
    "16 de noviembre de 2026",
  );
});
