import test from "node:test";
import assert from "node:assert/strict";
import { initialData, updateTrainingProfile, type AppData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import {
  createPreferencesSave,
  positionChangeConfirmation,
} from "../src/screens/preferencesSave";

test("canceling a changed position preserves saved data, plan, and navigation", () => {
  const saved: AppData = {
    ...initialData(),
    profile: { ...initialData().profile, position: "Midfielder" as const },
    plan: ["inside", "sole", "inside-cut"],
    planCustomized: true,
  };
  let data = saved;
  let backs = 0;
  let confirms = 0;
  let actions!: { onConfirm: () => void; onCancel: () => void };
  const request = createPreferencesSave();
  const draft = { ...saved.profile, position: "Forward" as const };
  const save = () => {
    data = updateTrainingProfile(data, draft, drills);
    backs++;
  };
  const options = {
    savedProfile: data.profile,
    draftProfile: draft,
    confirm: (next: typeof actions) => {
      confirms++;
      actions = next;
    },
    save,
  };
  request(options);
  request(options);
  assert.equal(confirms, 1, "Repeated Save does not stack dialogs");
  assert.equal(data, saved);
  assert.equal(backs, 0);
  actions.onCancel();
  actions.onConfirm();
  assert.equal(data, saved, "A dismissed dialog cannot commit a stale action");
  assert.equal(data.plan, saved.plan);
  assert.equal(backs, 0);
  request(options);
  assert.equal(confirms, 2, "Cancel leaves the draft available to save again");
  actions.onConfirm();
  actions.onConfirm();
  request(options);
  assert.equal(data.profile.position, "Forward");
  assert.equal(backs, 1, "Confirmation writes and navigates exactly once");
  assert.equal(confirms, 2);
});

test("unchanged position, changed focus or schedule save without confirmation", () => {
  const saved = { ...initialData().profile, position: "Defender" as const };
  for (const draft of [
    { ...saved },
    { ...saved, goal: "Passing" as const },
    { ...saved, days: ["Tue"], minutes: 30 },
    { ...saved, ageBand: "adult" as const },
  ]) {
    let saves = 0;
    createPreferencesSave()({
      savedProfile: saved,
      draftProfile: draft,
      confirm: () => assert.fail("Only an actual position change needs confirmation"),
      save: () => saves++,
    });
    assert.equal(saves, 1);
  }
});

test("setting a previously unset position also requires confirmation", () => {
  let confirmed = false;
  let saves = 0;
  createPreferencesSave()({
    savedProfile: {},
    draftProfile: { position: "Goalkeeper" },
    confirm: ({ onConfirm }) => {
      confirmed = true;
      assert.equal(saves, 0);
      onConfirm();
    },
    save: () => saves++,
  });
  assert.equal(confirmed, true);
  assert.equal(saves, 1);
});

test("position confirmation explains rebuilding and active-session timing in both languages", () => {
  const english = positionChangeConfirmation("Forward", false, "en");
  assert.equal(english.title, "Change position?");
  assert.match(english.message, /plan will be rebuilt.*Forward/);
  assert.equal(english.confirm, "Change position");
  const spanish = positionChangeConfirmation("Goalkeeper", false, "es");
  assert.match(spanish.message, /plan de entrenamiento se volverá a crear.*Portero/);
  assert.equal(spanish.confirm, "Cambiar posición");
  assert.equal(spanish.cancel, "Cancelar");
  assert.match(
    positionChangeConfirmation("Forward", true, "en").message,
    /current session will stay the same.*next session/,
  );
  assert.match(
    positionChangeConfirmation("Forward", true, "es").message,
    /sesión actual seguirá igual.*próxima sesión/,
  );
});
