import test from "node:test";
import assert from "node:assert/strict";
import { drills } from "../src/data/drills";
import { trainingNeedCue } from "../src/i18n/trainingNeedCue";
import {
  helpAreaIds,
  obstaclesForPriority,
  supportedGoalForPriority,
  type HelpArea,
} from "../src/domain/trainingNeeds";

const drill = (id: string) => {
  const found = drills.find((entry) => entry.id === id);
  assert.ok(found, `real drill ${id}`);
  return found;
};
const answers = (priority: HelpArea, ...obstacles: string[]) => ({
  helpAreas: [priority],
  priority,
  obstacles,
});

test("a selected passing concern adds actionable authored EN/ES guidance", () => {
  const selected = answers("passing", "pass-off-target");
  assert.equal(
    trainingNeedCue(selected, drill("push"), "en"),
    "Watch for: Notice which side the pass misses; adjust the next contact toward your intended lane.",
  );
  assert.equal(
    trainingNeedCue(selected, drill("push"), "es"),
    "Fíjate: Observa hacia qué lado falla el pase; ajusta el siguiente contacto hacia la línea prevista.",
  );
  assert.notEqual(
    trainingNeedCue(selected, drill("push"), "en"),
    trainingNeedCue(answers("passing", "pass-rushed"), drill("push"), "en"),
  );
});

test("every specific supported obstacle has guidance on a real relevant drill in both languages", () => {
  for (const priority of helpAreaIds) {
    for (const obstacle of obstaclesForPriority(priority).filter(
      (id) => id !== "not-sure",
    )) {
      const selected = answers(priority, obstacle);
      const relevant = drills.filter((entry) => trainingNeedCue(selected, entry, "en"));
      assert.ok(relevant.length, `${priority}/${obstacle} has a real consumer`);
      for (const entry of relevant) {
        assert.equal(entry.skill, supportedGoalForPriority(priority));
        assert.equal(entry.id.startsWith("keeper-"), false);
        const en = trainingNeedCue(selected, entry, "en")!;
        const es = trainingNeedCue(selected, entry, "es")!;
        assert.match(en, /^Watch for: /);
        assert.match(es, /^Fíjate: /);
        assert.notEqual(en, es);
        assert.equal(en.includes(obstacle), false);
      }
    }
  }
});

test("passing concern never leaks to goalkeeper, defensive or supporting skill work", () => {
  for (const obstacle of obstaclesForPriority("passing")) {
    const selected = answers("passing", obstacle);
    for (const entry of drills.filter(
      (item) => item.skill !== "Passing" || item.id.startsWith("keeper-"),
    ))
      assert.equal(
        trainingNeedCue(selected, entry, "en"),
        null,
        `${obstacle}/${entry.id}`,
      );
  }
  // Unknown/custom drills do not inherit advice merely by copying a skill label.
  assert.equal(
    trainingNeedCue(
      answers("passing", "pass-rushed"),
      { id: "custom-pass", skill: "Passing" },
      "en",
    ),
    null,
  );
});

test("movement-specific obstacles stay off drills that cannot rehearse that action", () => {
  const cases: [HelpArea, string, string, string][] = [
    ["first-touch", "touch-too-far", "receive-across", "sole"],
    ["ball-close", "lose-under-pressure", "shield-turn", "inside"],
    ["weaker-foot", "weak-pass", "weak-release-support", "weak-roll"],
    ["defending", "lose-player", "defend-deny-turn", "defend-jockey"],
    ["quickness", "slow-with-ball", "quick-return-read", "quick-ball-step"],
    ["stamina", "technique-fades", "stamina-touch-interval", "stamina-movement-loop"],
  ];
  for (const [priority, obstacle, positive, negative] of cases) {
    assert.ok(trainingNeedCue(answers(priority, obstacle), drill(positive), "en"));
    assert.equal(
      trainingNeedCue(answers(priority, obstacle), drill(negative), "en"),
      null,
    );
  }
});

test("multiple selections choose one relevant cue deterministically, skipping an inapplicable first choice", () => {
  const selected = answers("passing", "pass-rushed", "pass-off-target", "pass-rushed");
  assert.equal(
    trainingNeedCue(selected, drill("wall"), "en"),
    trainingNeedCue(
      answers("passing", "pass-off-target", "pass-rushed"),
      drill("wall"),
      "en",
    ),
  );
  assert.equal(
    trainingNeedCue(
      answers("quickness", "slow-with-ball", "slow-change-direction"),
      drill("quick-brake-return"),
      "en",
    ),
    trainingNeedCue(
      answers("quickness", "slow-change-direction"),
      drill("quick-brake-return"),
      "en",
    ),
  );
});

test("absent, legacy, unsure and invalid answers leave current guidance unchanged", () => {
  const unchanged = [
    undefined,
    {},
    { technical: "Passing", blocker: "I rush passes" },
    { priority: "passing", obstacles: ["pass-rushed"] },
    { helpAreas: ["passing"], priority: "finishing", obstacles: ["shot-rushed"] },
    { helpAreas: ["passing"], priority: "passing", obstacles: "pass-rushed" },
    answers("passing", "invented", "shot-rushed"),
    answers("passing", "not-sure"),
    answers("passing", "not-sure", "pass-rushed"),
  ];
  for (const selected of unchanged)
    assert.equal(trainingNeedCue(selected, drill("push"), "en"), null);
});

test("presentation does not mutate selected reflections or the drill's stage, instructions or safety guidance", () => {
  const selected = answers("passing", "pass-rushed", "pass-off-target");
  const entry = drill("wall");
  const before = JSON.stringify({ selected, entry });
  trainingNeedCue(selected, entry, "en");
  trainingNeedCue(selected, entry, "es");
  assert.equal(JSON.stringify({ selected, entry }), before);
});
