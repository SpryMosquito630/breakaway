import { advance, type Active, type History } from "./model";

/** A rendered control may act only on the block it described to the player. */
export function samePracticeBlock(live: Active | null, expected: Active): live is Active {
  return Boolean(
    live &&
    live.id === expected.id &&
    live.index === expected.index &&
    typeof live.ids[live.index] === "string" &&
    live.ids[live.index] === expected.ids[expected.index],
  );
}

export function advancePractice(
  live: Active | null,
  visible: Active,
  skip = false,
  now = Date.now(),
): { kind: "advance" | "finish"; active: Active } | null {
  if (!live || !samePracticeBlock(live, visible)) return null;
  const active = advance(live, skip, Math.max(live.last, now));
  return { kind: active.index >= active.ids.length ? "finish" : "advance", active };
}

/** Summarize saved drill results rather than an in-flight navigation counter. */
export function practiceResultSummary(history: History): string | undefined {
  if (!history.drills?.length)
    return history.skipped ? `${history.skipped} skipped or finished early.` : undefined;
  const partial = history.drills.filter((result) => result.status === "partial").length;
  const skipped = history.drills.filter((result) => result.status === "skipped").length;
  const parts: string[] = [];
  if (partial) parts.push(`${partial} partial ${partial === 1 ? "drill" : "drills"}`);
  if (skipped) parts.push(`${skipped} skipped`);
  return parts.length ? `${parts.join(" · ")}.` : undefined;
}
