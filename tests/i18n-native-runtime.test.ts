import test from "node:test";
import assert from "node:assert/strict";
import { plural, type Locale } from "../src/i18n/catalog";
import { countLabel } from "../src/i18n/templates";

test("Library count labels survive missing or incomplete native PluralRules", () => {
  const original = Object.getOwnPropertyDescriptor(Intl, "PluralRules")!;
  const values = [
    0,
    -0,
    1,
    -1,
    2,
    0.5,
    -1.5,
    1.5,
    0.9994,
    0.9995,
    0.9999,
    1.0001,
    1.0004,
    1.0005,
    -1.0001,
    1_000_000,
    NaN,
    Infinity,
    -Infinity,
  ];
  const locales: Locale[] = ["en", "es"];
  const expected = locales.map((locale) =>
    values.map((value) => ({
      category: new Intl.PluralRules(locale).select(value) === "one" ? "one" : "other",
      label: countLabel(value, "drills", locale),
    })),
  );
  const unavailableImplementations = [
    undefined,
    {},
    class {
      constructor() {
        throw new TypeError("PluralRules unavailable for locale");
      }
    },
    class {
      select() {
        throw new TypeError("PluralRules selection unavailable");
      }
    },
  ];
  try {
    for (const implementation of unavailableImplementations) {
      Object.defineProperty(Intl, "PluralRules", {
        ...original,
        value: implementation,
      });
      locales.forEach((locale, localeIndex) => {
        values.forEach((value, valueIndex) => {
          const context = `${locale}: ${value}, implementation ${String(implementation)}`;
          assert.equal(
            plural(value, { one: "one", other: "other" }, locale),
            expected[localeIndex][valueIndex].category,
            context,
          );
          assert.equal(
            countLabel(value, "drills", locale),
            expected[localeIndex][valueIndex].label,
            context,
          );
        });
      });
      assert.equal(countLabel(1, "drills", "en"), "1 drill");
      assert.equal(countLabel(2, "drills", "es"), "2 ejercicios");
    }
  } finally {
    Object.defineProperty(Intl, "PluralRules", original);
  }
});

test("plural fallback also tolerates a runtime without Intl", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "Intl")!;
  try {
    Object.defineProperty(globalThis, "Intl", { ...original, value: undefined });
    for (const locale of ["en", "es"] as const) {
      for (const value of [0, 1, -1, 2, 0.5, 1.5]) {
        assert.equal(
          plural(value, { one: "one", other: "other" }, locale),
          Math.abs(value) === 1 ? "one" : "other",
        );
      }
    }
  } finally {
    Object.defineProperty(globalThis, "Intl", original);
  }
});
