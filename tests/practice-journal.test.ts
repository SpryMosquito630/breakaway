import test from "node:test";
import assert from "node:assert/strict";
import { initialData } from "../src/domain/model";
import {
  sanitizePracticeNotes,
  noteSessionLink,
  savePracticeNote,
  type PracticeNote,
} from "../src/domain/practiceJournal";
import { trainingBackup, readTrainingBackup } from "../src/domain/trainingBackup";
import { drills } from "../src/data/drills";
import { restoreAppData } from "../src/domain/storage";
const note: PracticeNote = {
  id: "note-one",
  date: "2026-11-16T12:00:00Z",
  kind: "training",
  focus: "  First touch  ",
  next: "Look before receiving",
};
test("journal validates, bounds and deduplicates typed entries without changing practice metrics", () => {
  const data = initialData();
  const added = savePracticeNote(data, note);
  assert.equal(added.practiceNotes?.[0].focus, "First touch");
  assert.equal(added.history.length, 0);
  assert.equal(added.benchmarks.length, 0);
  const edited = savePracticeNote(added, { ...note, next: "Try left" });
  assert.equal(edited.practiceNotes?.length, 1);
  assert.equal(edited.practiceNotes?.[0].next, "Try left");
  assert.throws(() => savePracticeNote(data, { ...note, sessionId: "not-real" }));
  assert.throws(() => savePracticeNote(data, { ...note, focus: "", next: "" }));
  assert.deepEqual(
    sanitizePracticeNotes([
      null,
      { ...note, id: "bad" },
      { ...note, focus: "x".repeat(501) },
      { ...note, date: "bad" },
    ]),
    [],
  );
  assert.equal(sanitizePracticeNotes([note, note]).length, 1);
});
test("training backup roundtrips notebook without exporting it to coach context", () => {
  const data = savePracticeNote({ ...initialData(), onboarded: true }, note);
  const restored = readTrainingBackup(trainingBackup(data), drills);
  assert.deepEqual(restored.practiceNotes, data.practiceNotes);
});
test("editing preserves original link choices and orphan imported links don't trap note editing", () => {
  assert.equal(noteSessionLink(note, "another-session"), undefined);
  assert.equal(
    noteSessionLink({ ...note, sessionId: "original-session" }, "another-session"),
    "original-session",
  );
  assert.equal(noteSessionLink(null, "selected-session"), "selected-session");
  const data = restoreAppData(
    JSON.stringify({
      ...initialData(),
      onboarded: true,
      practiceNotes: [{ ...note, sessionId: "missing" }],
    }),
    drills,
  );
  assert.equal(data.practiceNotes?.[0].sessionId, undefined);
  assert.equal(data.practiceNotes?.[0].next, note.next);
  assert.doesNotThrow(() =>
    savePracticeNote(data, { ...data.practiceNotes![0], next: "Still editable" }),
  );
});
