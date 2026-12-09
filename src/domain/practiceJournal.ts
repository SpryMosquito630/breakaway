import type { AppData } from "./model";
export type PracticeNote = {
  id: string;
  date: string;
  kind: "training" | "match";
  focus: string;
  next: string;
  sessionId?: string;
};
export const MAX_PRACTICE_NOTES = 200;
/** An existing unlinked note stays unlinked when opened from another session. */
export function noteSessionLink(existing: PracticeNote | null, selected: unknown) {
  if (existing) return existing.sessionId;
  return typeof selected === "string" && selected.length <= 100 ? selected : undefined;
}
export function sanitizePracticeNotes(value: unknown): PracticeNote[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .filter((n): n is PracticeNote => {
      if (
        !n ||
        typeof n !== "object" ||
        typeof n.id !== "string" ||
        !/^note-[a-z0-9-]{1,80}$/.test(n.id) ||
        seen.has(n.id) ||
        typeof n.date !== "string" ||
        !Number.isFinite(Date.parse(n.date)) ||
        !["training", "match"].includes(n.kind) ||
        typeof n.focus !== "string" ||
        n.focus.length > 500 ||
        typeof n.next !== "string" ||
        n.next.length > 500 ||
        (!n.focus.trim() && !n.next.trim())
      )
        return false;
      seen.add(n.id);
      return true;
    })
    .map(({ id, date, kind, focus, next, sessionId }) => ({
      id,
      date,
      kind,
      focus: focus.trim(),
      next: next.trim(),
      ...(typeof sessionId === "string" && sessionId.length <= 100 ? { sessionId } : {}),
    }))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, MAX_PRACTICE_NOTES);
}
export function savePracticeNote(data: AppData, note: PracticeNote): AppData {
  const valid = sanitizePracticeNotes([note])[0];
  if (!valid) throw Error("Write a note or a next step before saving.");
  if (valid.sessionId && !data.history.some((s) => s.id === valid.sessionId))
    throw Error("This practice session is no longer available.");
  const existing = data.practiceNotes ?? [];
  if (!existing.some((n) => n.id === valid.id) && existing.length >= MAX_PRACTICE_NOTES)
    throw Error(
      "Your notebook has 200 entries. Delete an old note before adding another.",
    );
  return {
    ...data,
    practiceNotes: sanitizePracticeNotes([
      valid,
      ...existing.filter((n) => n.id !== valid.id),
    ]),
  };
}
