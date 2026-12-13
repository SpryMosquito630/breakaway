import { advance, tick, type Active, type History } from "./model";
import { SET_REST_SECONDS, validPracticeSetClock } from "./practiceSets";

/** A rendered control may act only on the block it described to the player. */
export function samePracticeBlock(live: Active | null, expected: Active): live is Active {
  return Boolean(
    live &&
    live.id === expected.id &&
    live.index === expected.index &&
    live.setClock?.index === expected.setClock?.index &&
    live.setClock?.phase === expected.setClock?.phase &&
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

/** Skip only the segment described by the rendered control, crediting elapsed work once. */
export function skipPracticeSegment(
  live: Active | null,
  visible: Active,
  now = Date.now(),
): Active | null {
  if (
    !live ||
    !samePracticeBlock(live, visible) ||
    live.phase !== "timer" ||
    live.remaining <= 0 ||
    !validPracticeSetClock(live)
  )
    return null;
  const snapshot = tick(live, Math.max(live.last, now));
  // A delayed tap may finish its visible segment naturally; never skip the next one.
  if (snapshot.remaining <= 0 || !samePracticeBlock(snapshot, visible)) return snapshot;
  const segment = snapshot.setClock;
  const skipped = segment?.remaining ?? snapshot.remaining;
  const next: Active = {
    ...snapshot,
    last: Math.max(snapshot.last, now),
    remaining: Math.max(0, snapshot.remaining - skipped),
    warningSent: false,
    finishSent: false,
  };
  if (!segment) {
    next.skippedWork = [skipped];
    next.blockElapsed =
      snapshot.blockElapsed ?? Math.max(0, snapshot.duration - snapshot.remaining);
  } else {
    next.setClock = { ...segment };
    if (segment.phase === "work") {
      next.skippedWork = [...(snapshot.skippedWork ?? segment.work.map(() => 0))];
      next.skippedWork[segment.index] += skipped;
      next.setClock.phase = segment.index < segment.work.length - 1 ? "rest" : "work";
      next.setClock.remaining = next.remaining > 0 ? SET_REST_SECONDS : 0;
    } else {
      next.setClock.index++;
      next.setClock.phase = "work";
      next.setClock.remaining = segment.work[next.setClock.index];
    }
  }
  next.running = snapshot.running && next.remaining > 0;
  return next;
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
