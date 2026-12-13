import test from "node:test";
import assert from "node:assert/strict";
import { playerCardRatings } from "../src/domain/playerCardRatings";
import { skillProfile } from "../src/domain/skillProfile";
import type { AssessmentSkill, SkillAssessment } from "../src/domain/assessments";
import {
  playerCardOverallLabel,
  playerCardStartingLabel,
  playerCardStatus,
  playerCardCoverageLabel,
} from "../src/i18n/playerCard";

const result = (skill: AssessmentSkill, value: number, day = 1): SkillAssessment => ({
  id: `${skill}-${day}`,
  skill,
  value,
  protocolVersion: 1,
  date: new Date(Date.UTC(2026, 10, day)).toISOString(),
});

test("fresh cards start all six stats and overall at 50 without assessing or changing the actual profile", () => {
  const profile = skillProfile(false, []);
  const before = JSON.stringify(profile);
  const card = playerCardRatings(profile);
  assert.equal(card.overall, 50);
  assert.equal(card.tested, 0);
  assert.equal(card.starting, true);
  assert.equal(card.skills.length, 6);
  assert.ok(card.skills.every((skill) => skill.rating === 50 && skill.starting));
  assert.equal(JSON.stringify(profile), before);
  assert.equal(profile.overall, null);
  assert.ok(
    profile.skills.every(
      (skill) => skill.rating === null && !skill.latest && !skill.history.length,
    ),
  );
});

test("partial cards retain a tested zero and replace only missing values with starting ratings", () => {
  const profile = skillProfile(false, [result("passing", 0)]);
  const card = playerCardRatings(profile);
  assert.equal(card.skills.find((skill) => skill.id === "passing")?.rating, 0);
  assert.equal(card.skills.find((skill) => skill.id === "passing")?.starting, false);
  assert.equal(card.skills.filter((skill) => skill.starting).length, 5);
  assert.equal(card.tested, 1);
  assert.equal(card.overall, 42);
  assert.equal(profile.overall, null);
  assert.equal(profile.coverage, 1);
});

test("all tested cards use the actual overall and latest chronological saved scores including declines", () => {
  const saved = [
    result("pace", 5),
    result("shooting", 7),
    result("passing", 15),
    result("dribbling", 18),
    result("defending", 12),
    result("physical", 72),
  ];
  const full = skillProfile(false, saved);
  assert.equal(playerCardRatings(full).overall, 70);
  assert.equal(playerCardRatings(full).overall, full.overall);
  assert.equal(playerCardRatings(full).starting, false);
  assert.equal(playerCardRatings(full).tested, 6);
  const decline = skillProfile(false, [result("passing", 0, 2), ...saved]);
  assert.equal(playerCardRatings(decline).overall, decline.overall);
  assert.equal(
    playerCardRatings(decline).skills.find((skill) => skill.id === "passing")?.rating,
    0,
  );
  assert.equal(decline.skills.find((skill) => skill.id === "passing")?.history.length, 2);
});

test("starting, mixed and fully tested card copy is explicit in English and Spanish", () => {
  assert.equal(playerCardStatus(0, "en"), "Starting ratings");
  assert.equal(playerCardStatus(0, "es"), "Puntuaciones iniciales");
  assert.match(playerCardStatus(2, "en", 50), /2 of 6 tested.*50/);
  assert.match(playerCardStatus(2, "es", 50), /2 de 6 evaluadas.*50/);
  assert.equal(playerCardStatus(6, "en"), "Based on saved skill tests.");
  assert.equal(playerCardStatus(6, "es"), "Basado en pruebas de habilidades guardadas.");
  assert.equal(playerCardStartingLabel(50, "en"), "50 starting rating");
  assert.match(playerCardStartingLabel(50, "es"), /50.*inicial/);
  assert.match(playerCardOverallLabel(50, true, "en"), /includes starting ratings/);
  assert.match(playerCardOverallLabel(50, true, "es"), /incluye puntuaciones iniciales/);
});

test("compact visible coverage keeps the tested count explicit in both locales", () => {
  for (const tested of [0, 1, 3, 6]) {
    assert.equal(playerCardCoverageLabel(tested, "en"), `${tested}/6 tested`);
    assert.equal(playerCardCoverageLabel(tested, "es"), `${tested}/6 evaluadas`);
  }
  const card = playerCardRatings(skillProfile(false, [result("passing", 0)]));
  assert.equal(playerCardCoverageLabel(card.tested, "en"), "1/6 tested");
});
