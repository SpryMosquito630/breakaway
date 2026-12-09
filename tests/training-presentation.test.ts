import test from "node:test";
import assert from "node:assert/strict";
import { initialData, makeSession } from "../src/domain/model";
import { setTodayMinutes } from "../src/domain/sessionTime";
import { programName } from "../src/i18n/presentProgram";
import {
  sessionFocusLabel,
  sessionPositionLabel,
  plannedSessionLabel,
} from "../src/i18n/trainingPresentation";

const now = new Date(2026, 10, 24, 12);

test("session focus uses the actual help request only while it matches the selected training focus", () => {
  const data = initialData();
  data.onboardingAnswers = { helpAreas: ["first-touch"], priority: "first-touch" };
  assert.equal(sessionFocusLabel(data, "en", now), "My first touch");
  assert.equal(sessionFocusLabel(data, "es", now), "Mi primer toque");
  data.profile.goal = "Passing";
  assert.equal(sessionFocusLabel(data, "en", now), "Passing");
  data.profile.goal = "Ball control";
  data.planCustomized = true;
  assert.equal(sessionFocusLabel(data, "en", now), "Your custom plan");
  data.planCustomized = false;
  data.trainingPreferences = { pathId: "forward", weeklyTarget: 3, matchDays: [] };
  assert.equal(sessionFocusLabel(data, "en", now), "Ball control");
});

test("active presentation keeps saved timing after current settings change and avoids an unsaved position claim", () => {
  const data = setTodayMinutes(initialData(), 10, now);
  data.profile.position = "Forward";
  assert.equal(sessionPositionLabel(data, "en"), "Forward");
  data.active = makeSession(["sole", "inside", "weak"], 20);
  assert.equal(plannedSessionLabel(data, "en", now), "20 min planned");
  assert.equal(plannedSessionLabel(data, "es", now), "20 min previstos");
  assert.equal(sessionFocusLabel(data, "en", now), "Saved session");
  assert.equal(sessionPositionLabel(data, "en"), undefined);
  data.active = null;
  assert.equal(plannedSessionLabel(data, "en", now), "10 min planned");
  assert.equal(
    plannedSessionLabel(data, "en", new Date(2026, 10, 25, 12)),
    "15 min planned",
  );
});

test("an active program takes precedence over a requested focus, while paused and manual plans keep their own context", () => {
  const data = initialData();
  data.onboardingAnswers = { helpAreas: ["first-touch"], priority: "first-touch" };
  data.trainingProgram = { id: "midfielder-4-week", startedAt: now.toISOString() };
  assert.equal(
    sessionFocusLabel(data, "en", now),
    programName("midfielder-4-week", "en"),
  );
  data.planCustomized = true;
  assert.equal(sessionFocusLabel(data, "en", now), "Your custom plan");
  data.planCustomized = false;
  data.trainingProgram.paused = true;
  assert.equal(sessionFocusLabel(data, "en", now), "My first touch");
  data.active = makeSession([], 15);
  assert.equal(plannedSessionLabel(data, "en", now), "0 min planned");
});
