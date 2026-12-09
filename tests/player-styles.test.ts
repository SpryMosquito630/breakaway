import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import {
  centeredPlayerStyleIndex,
  playerStyles,
  playerStylesForPosition,
  pitchPositions,
} from "../src/domain/playerStyles";

test("carousel selection follows the nearest centered card and clamps overscroll", () => {
  const stride = 301.5;
  assert.equal(centeredPlayerStyleIndex(0, stride, 4), 0);
  assert.equal(centeredPlayerStyleIndex(stride / 2 - 0.1, stride, 4), 0);
  assert.equal(centeredPlayerStyleIndex(stride / 2, stride, 4), 1);
  assert.equal(centeredPlayerStyleIndex(stride * 2, stride, 4), 2);
  assert.equal(centeredPlayerStyleIndex(-80, stride, 4), 0);
  assert.equal(centeredPlayerStyleIndex(stride * 9, stride, 4), 3);
  assert.equal(centeredPlayerStyleIndex(NaN, stride, 4), 0);
  assert.equal(centeredPlayerStyleIndex(10, 0, 4), 0);
});
import {
  patchFlowDraft,
  isFlowStepReady,
  answerOptions,
  sanitizeOnboardingAnswers,
  type FlowDraft,
} from "../src/domain/onboardingFlow";
import { positions, initialData } from "../src/domain/model";
import { restoreAppData } from "../src/domain/storage";
import { drills } from "../src/data/drills";

const names = (
  position: Parameters<typeof playerStylesForPosition>[0],
  detail?: string,
) => playerStylesForPosition(position, detail).map((player) => player.name);

test("every detailed pitch role has deliberately chosen inspirations", () => {
  const expected = {
    ST: ["Harry Kane", "Kylian Mbappé", "Lionel Messi", "Son Heung-Min"],
    LW: ["Kylian Mbappé", "Mohamed Salah", "Bukayo Saka", "Son Heung-Min"],
    RW: ["Kylian Mbappé", "Mohamed Salah", "Bukayo Saka", "Son Heung-Min"],
    LM: ["Kylian Mbappé", "Mohamed Salah", "Bukayo Saka", "Son Heung-Min"],
    RM: ["Kylian Mbappé", "Mohamed Salah", "Bukayo Saka", "Son Heung-Min"],
    AM: ["Kevin De Bruyne", "Pedri", "Bukayo Saka", "Lionel Messi"],
    CM: ["Kevin De Bruyne", "Pedri", "Declan Rice", "Joshua Kimmich"],
    DM: ["Sergio Busquets", "Declan Rice", "Joshua Kimmich", "David Alaba"],
    LB: ["Andrew Robertson", "Theo Hernández", "Alphonso Davies", "David Alaba"],
    RB: ["Achraf Hakimi", "Trent Alexander-Arnold", "Jules Koundé", "Joshua Kimmich"],
    CB: ["Virgil van Dijk", "William Saliba", "Jules Koundé", "David Alaba"],
    GK: ["Manuel Neuer", "Alisson Becker", "Thibaut Courtois", "Ederson"],
    Exploring: ["Kylian Mbappé", "Pedri", "Virgil van Dijk", "Manuel Neuer"],
  };
  assert.deepEqual([...pitchPositions].sort(), Object.keys(expected).sort());
  for (const [detail, choices] of Object.entries(expected)) {
    assert.deepEqual(names(undefined, detail), choices, detail);
    assert.ok(choices.length >= 4, detail);
    assert.equal(new Set(choices).size, choices.length);
    for (const playstyle of choices)
      assert.equal(
        isFlowStepReady({ answers: { positionDetail: detail, playstyle } }, "playstyle"),
        true,
      );
    assert.equal(
      isFlowStepReady({ answers: { positionDetail: detail } }, "playstyle"),
      false,
    );
  }
});

test("all 13 rendered pitch markers have at least four distinct photo-backed choices", () => {
  const source = readFileSync(resolve("src/screens/Onboarding.tsx"), "utf8");
  const markers = source
    .match(/const pitches:[\s\S]*?= \[([\s\S]*?)\];/)![1]
    .matchAll(/short: "([A-Z]+)"/g);
  const details = [...markers].map((match) => match[1]);
  assert.equal(details.length, 13);
  assert.equal(details.filter((detail) => detail === "CB").length, 2);
  for (const detail of details) {
    const roster = playerStylesForPosition(undefined, detail);
    assert.ok(roster.length >= 4, detail);
    assert.equal(new Set(roster.map((player) => player.id)).size, roster.length, detail);
    for (const player of roster)
      assert.ok(
        existsSync(resolve("assets/player-styles", `${player.id}.jpg`)),
        player.id,
      );
  }
});

test("broad-only and legacy unknown pitch roles use representative fallbacks", () => {
  for (const position of positions) {
    const choices = names(position);
    assert.ok(choices.length >= 4, position);
    assert.deepEqual(names(position, "legacy-unknown"), choices);
    assert.equal(isFlowStepReady({ position }, "playstyle"), false);
  }
  assert.deepEqual(names(undefined), names("Still exploring"));
  assert.deepEqual(names("Goalkeeper"), names("Goalkeeper", "GK"));
  assert.ok(names("Defender").includes("Andrew Robertson"));
  assert.deepEqual(names("Forward"), [
    "Harry Kane",
    "Kylian Mbappé",
    "Mohamed Salah",
    "Son Heung-Min",
  ]);
});

test("changing role atomically clears incompatible inspiration and retains compatible choices", () => {
  const draft: FlowDraft = {
    position: "Midfielder",
    goal: "Passing",
    answers: { positionDetail: "CM", playstyle: "Declan Rice", name: "Alex" },
  };
  const compatible = patchFlowDraft(draft, {
    position: "Midfielder",
    answers: { positionDetail: "DM" },
  });
  assert.equal(compatible.answers?.playstyle, "Declan Rice");
  const changed = patchFlowDraft(draft, {
    position: "Goalkeeper",
    answers: { positionDetail: "GK" },
  });
  assert.equal(changed.position, "Goalkeeper");
  assert.equal(changed.answers?.positionDetail, "GK");
  assert.equal(changed.answers?.playstyle, undefined);
  assert.equal(changed.answers?.name, "Alex");
  assert.equal(changed.goal, "Passing");
  assert.equal(isFlowStepReady(changed, "playstyle"), false);
  assert.equal(draft.answers?.playstyle, "Declan Rice");
  const broadOnly = patchFlowDraft(draft, { position: "Forward" });
  assert.equal(broadOnly.answers?.positionDetail, undefined);
  assert.equal(broadOnly.answers?.playstyle, undefined);
  const unchanged = patchFlowDraft(draft, { answers: { name: "Sam" } });
  assert.equal(unchanged.answers?.playstyle, "Declan Rice");
  assert.equal(
    patchFlowDraft({}, { position: "Forward", answers: { positionDetail: "ST" } }).answers
      ?.playstyle,
    undefined,
  );
});

test("a stale hidden selection cannot enable Continue even before normalization", () => {
  for (const playstyle of ["Kevin De Bruyne", "Erling Haaland", "invented player", ""]) {
    assert.equal(
      isFlowStepReady(
        { position: "Goalkeeper", answers: { positionDetail: "GK", playstyle } },
        "playstyle",
      ),
      false,
    );
  }
  assert.equal(
    isFlowStepReady(
      {
        position: "Goalkeeper",
        answers: { positionDetail: "GK", playstyle: "Manuel Neuer" },
      },
      "playstyle",
    ),
    true,
  );
});

test("all existing and new inspiration names round-trip without touching history", () => {
  const history = [
    {
      id: "kept",
      date: "2026-11-01T12:00:00Z",
      seconds: 180,
      done: 1,
      skipped: 0,
      total: 1,
      completed: true,
    },
  ];
  for (const player of playerStyles) {
    assert.ok(answerOptions.playstyle.includes(player.name));
    assert.deepEqual(sanitizeOnboardingAnswers({ playstyle: player.name }), {
      playstyle: player.name,
    });
    const restored = restoreAppData(
      JSON.stringify({
        ...initialData(),
        history,
        onboardingAnswers: { playstyle: player.name },
      }),
      drills,
    );
    assert.equal(restored.onboardingAnswers?.playstyle, player.name);
    assert.deepEqual(
      restored.history,
      restoreAppData(JSON.stringify({ ...initialData(), history }), drills).history,
    );
  }
  assert.equal(sanitizeOnboardingAnswers({ playstyle: "invented player" }), undefined);
});

test("every catalog photo has a stable bundled image and a linked license credit", () => {
  const manifest = JSON.parse(
    readFileSync(resolve("assets/player-styles/manifest.json"), "utf8"),
  ) as {
    file: string;
    author: string;
    sourceUrl: string;
    licenseUrl: string;
    bytes: number;
    sha256: string;
  }[];
  const mapping = readFileSync(resolve("src/data/playerStyleImages.ts"), "utf8");
  for (const player of playerStyles) {
    const file = `${player.id}.jpg`;
    assert.ok(existsSync(resolve("assets/player-styles", file)), file);
    assert.ok(mapping.includes(`assets/player-styles/${file}`), file);
    const credit = manifest.find((entry) => entry.file === file);
    assert.ok(credit?.author, file);
    assert.match(credit.sourceUrl, /^https:\/\/commons.wikimedia.org\/wiki\/File:/);
    assert.match(credit.licenseUrl, /^https:\/\/creativecommons.org\//);
    const bytes = readFileSync(resolve("assets/player-styles", file));
    assert.equal(bytes.length, credit.bytes, `${file} byte size`);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      credit.sha256,
      `${file} checksum`,
    );
  }
});

test("legacy Haaland answers survive restore without becoming a visible or automatic selection", () => {
  const answers = { positionDetail: "ST", playstyle: "Erling Haaland" } as const;
  assert.ok(playerStyles.some((player) => player.name === answers.playstyle));
  assert.deepEqual(sanitizeOnboardingAnswers(answers), answers);
  const restored = restoreAppData(
    JSON.stringify({ ...initialData(), onboardingAnswers: answers }),
    drills,
  );
  assert.deepEqual(restored.onboardingAnswers, answers);
  for (const detail of pitchPositions) {
    assert.ok(!names(undefined, detail).includes(answers.playstyle), detail);
    assert.equal(
      isFlowStepReady({ answers: { ...answers, positionDetail: detail } }, "playstyle"),
      false,
      detail,
    );
  }
  for (const position of positions) {
    assert.ok(!names(position).includes(answers.playstyle), position);
    assert.equal(
      isFlowStepReady(
        { position, answers: { playstyle: answers.playstyle } },
        "playstyle",
      ),
      false,
      position,
    );
  }
  assert.equal(
    isFlowStepReady(
      { position: "Forward", answers: { positionDetail: "ST" } },
      "playstyle",
    ),
    false,
  );
});
