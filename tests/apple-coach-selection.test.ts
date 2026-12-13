import test from "node:test";
import assert from "node:assert/strict";
import {
  AppleCoachSelection,
  initialCoachMode,
} from "../src/coachAi/appleCoachSelection";

const emptyIdleVisible = { empty: true, idle: true, visible: true };

test("ready Apple becomes the default only on an untouched empty local chat", () => {
  const selection = new AppleCoachSelection();
  assert.deepEqual(
    selection.completeAvailability(
      selection.beginAvailability(),
      "available",
      emptyIdleVisible,
    ),
    { accepted: true, mode: "apple" },
  );
  for (const status of ["unsupported", "disabled", "notReady", "unavailable"] as const)
    assert.equal(
      selection.completeAvailability(
        selection.beginAvailability(),
        status,
        emptyIdleVisible,
      ).mode,
      "offline",
    );
});

test("typing, deleting a draft or sending fence a late ready result for this chat", () => {
  for (const action of ["type", "delete draft", "send"]) {
    const selection = new AppleCoachSelection();
    const pending = selection.beginAvailability();
    selection.interact();
    assert.equal(
      selection.completeAvailability(pending, "available", emptyIdleVisible).mode,
      null,
      action,
    );
    assert.equal(
      selection.completeAvailability(
        selection.beginAvailability(),
        "available",
        emptyIdleVisible,
      ).mode,
      null,
      `${action} foreground retry`,
    );
  }
});

test("explicit guide or remote choices survive late checks, foreground and new chat", () => {
  for (const choice of ["guide", "remote"] as const) {
    const selection = new AppleCoachSelection();
    const pending = selection.beginAvailability();
    selection.choose(choice);
    assert.equal(
      selection.completeAvailability(pending, "available", emptyIdleVisible).mode,
      null,
    );
    selection.newChat();
    assert.equal(
      selection.completeAvailability(
        selection.beginAvailability(),
        "available",
        emptyIdleVisible,
      ).mode,
      null,
    );
    assert.equal(
      selection.completeAvailability(
        selection.beginAvailability(),
        "unsupported",
        emptyIdleVisible,
      ).mode,
      null,
    );
  }
});

test("existing messages, busy work, blur and background prevent unsolicited switches", () => {
  for (const state of [
    { ...emptyIdleVisible, empty: false },
    { ...emptyIdleVisible, idle: false },
    { ...emptyIdleVisible, visible: false },
  ]) {
    const selection = new AppleCoachSelection();
    assert.equal(
      selection.completeAvailability(selection.beginAvailability(), "available", state)
        .mode,
      null,
    );
  }
});

test("only the latest availability result can affect status or default", () => {
  const selection = new AppleCoachSelection();
  const older = selection.beginAvailability();
  const newer = selection.beginAvailability();
  assert.deepEqual(selection.completeAvailability(newer, "notReady", emptyIdleVisible), {
    accepted: true,
    mode: "offline",
  });
  assert.deepEqual(selection.completeAvailability(older, "available", emptyIdleVisible), {
    accepted: false,
    mode: null,
  });
});

test("foreground can recover a newly ready model only before the player interacts", () => {
  const selection = new AppleCoachSelection();
  assert.equal(
    selection.completeAvailability(
      selection.beginAvailability(),
      "notReady",
      emptyIdleVisible,
    ).mode,
    "offline",
  );
  assert.equal(
    selection.completeAvailability(
      selection.beginAvailability(),
      "available",
      emptyIdleVisible,
    ).mode,
    "apple",
  );
  selection.interact();
  assert.equal(
    selection.completeAvailability(
      selection.beginAvailability(),
      "disabled",
      emptyIdleVisible,
    ).mode,
    null,
  );
});

test("new default chat can select Apple again while pre-reset availability stays fenced", () => {
  const selection = new AppleCoachSelection();
  selection.interact();
  const beforeReset = selection.beginAvailability();
  selection.newChat();
  assert.equal(
    selection.completeAvailability(beforeReset, "available", emptyIdleVisible).mode,
    null,
  );
  assert.equal(
    selection.completeAvailability(
      selection.beginAvailability(),
      "available",
      emptyIdleVisible,
    ).mode,
    "apple",
  );
});

test("manual Apple switch stays stable for its chat and rechecks on a fresh chat", () => {
  const selection = new AppleCoachSelection();
  const pending = selection.beginAvailability();
  selection.choose("apple");
  assert.equal(
    selection.completeAvailability(pending, "notReady", emptyIdleVisible).mode,
    null,
  );
  selection.newChat();
  assert.equal(
    selection.completeAvailability(
      selection.beginAvailability(),
      "available",
      emptyIdleVisible,
    ).mode,
    "apple",
  );
  assert.equal(
    selection.completeAvailability(
      selection.beginAvailability(),
      "unsupported",
      emptyIdleVisible,
    ).mode,
    "offline",
  );
});

test("explicitly enabled remote deployment has default precedence only with allowed access", () => {
  assert.equal(initialCoachMode(true, true), "auto");
  assert.equal(initialCoachMode(true, false), "offline");
  assert.equal(initialCoachMode(false, true), "offline");
  assert.equal(initialCoachMode(false, false), "offline");
});

test("Apple availability cannot supersede remote deployment on initial, foreground or new chat checks", () => {
  const selection = new AppleCoachSelection();
  for (const status of [
    "available",
    "unsupported",
    "disabled",
    "notReady",
    "unavailable",
  ] as const) {
    assert.equal(
      selection.completeAvailability(selection.beginAvailability(), status, {
        ...emptyIdleVisible,
        remoteConfigured: true,
      }).mode,
      null,
    );
  }
  selection.newChat();
  assert.equal(
    selection.completeAvailability(selection.beginAvailability(), "available", {
      ...emptyIdleVisible,
      remoteConfigured: true,
    }).mode,
    null,
  );
  // The same free local default remains available when the remote deployment flag is off.
  assert.equal(
    selection.completeAvailability(selection.beginAvailability(), "available", {
      ...emptyIdleVisible,
      remoteConfigured: false,
    }).mode,
    "apple",
  );
});
