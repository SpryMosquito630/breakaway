import assert from "node:assert/strict";
import test from "node:test";
import { shotDisclosureKey, shotReviewProvider } from "../src/domain/shotDisclosure";

const service = {
  base: "https://analysis.example",
  jointViewAvailable: true,
  shotReviewAvailable: true,
  shotReviewProvider: "openai",
};

test("only an explicitly available named provider can receive technique frames", () => {
  assert.equal(shotReviewProvider(service), "openai");
  assert.equal(
    shotReviewProvider({ ...service, shotReviewProvider: "gemini" }),
    "gemini",
  );
  for (const provider of [undefined, null, "unknown"])
    assert.equal(shotReviewProvider({ ...service, shotReviewProvider: provider }), null);
  assert.equal(shotReviewProvider({ ...service, shotReviewAvailable: false }), null);
});

test("sharing scope binds endpoint, provider, capabilities and selected player", () => {
  const target = {
    version: 1 as const,
    sourceSha256: "a".repeat(64),
    timestampSeconds: 1,
    point: { x: 0.5, y: 0.5 },
  };
  const key = shotDisclosureKey(service, null);
  assert.equal(shotDisclosureKey({ ...service }, null), key);
  for (const changes of [
    { base: "https://another.example" },
    { hosted: true },
    { jointViewAvailable: false },
    { shotReviewAvailable: false },
    { shotReviewProvider: "gemini" },
    { shotReviewProvider: null },
    { targetSelectionAvailable: true },
    { targetSelectionContractVersion: 1 },
    { bodyRegionFeedbackAvailable: true },
  ])
    assert.notEqual(shotDisclosureKey({ ...service, ...changes }, null), key);
  assert.notEqual(shotDisclosureKey(service, target), key);
  assert.notEqual(
    shotDisclosureKey(service, { ...target, point: { x: 0.2, y: 0.5 } }),
    shotDisclosureKey(service, target),
  );
});
