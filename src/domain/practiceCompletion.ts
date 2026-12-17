import {
  creditedDrillResult,
  recap,
  type Active,
  type AppData,
  type Drill,
  type History,
} from "./model";
import { advancePractice, samePracticeBlock } from "./practiceActions";
import { deriveProgression } from "../progression/engine";

export function practiceBlockEnded(active: Active | null): boolean {
  return Boolean(
    active &&
    active.warmed &&
    active.phase === "timer" &&
    active.remaining <= 0 &&
    !active.running &&
    active.ids.length > 0 &&
    active.index >= 0 &&
    active.index < active.ids.length,
  );
}

export function finalPracticeBlockEnded(active: Active | null): boolean {
  return Boolean(
    active && practiceBlockEnded(active) && active.index === active.ids.length - 1,
  );
}

/** The final drill and history move together; old callbacks cannot append twice. */
export function finishPracticeData(
  data: AppData,
  expected: Active,
  finished: Active,
  now = Date.now(),
): AppData {
  if (
    !samePracticeBlock(data.active, expected) ||
    finished.id !== expected.id ||
    data.history.some((session) => session.id === expected.id)
  )
    return data;
  const result = recap(finished, now);
  return { ...data, active: null, history: [...data.history, result] };
}

export function finalPracticeResult(active: Active, now = Date.now()) {
  if (!finalPracticeBlockEnded(active)) return null;
  const command = advancePractice(active, active, false, now);
  return command?.kind === "finish" ? command.active : null;
}

export function successfulPractice(session: History) {
  // Celebrate recorded training, including a shorter session or a daily XP cap.
  // This is presentation eligibility; planned completion and XP stay canonical.
  return (
    session.total > 0 &&
    Number.isFinite(session.seconds) &&
    session.seconds > 0 &&
    Boolean(session.drills?.some(creditedDrillResult))
  );
}

/** Marginal credit from the canonical engine, including deduplication and its daily cap.
 * Call only with acknowledged persisted data. Preview never reads a real XP ledger. */
export function persistedPracticeXp(
  data: AppData,
  id: string,
  catalog: readonly Drill[],
  now = new Date(),
): number | null {
  if (!data.history.some((session) => session.id === id)) return null;
  const before = {
    ...data,
    history: data.history.filter((session) => session.id !== id),
  };
  return Math.max(
    0,
    deriveProgression(data, catalog, now).xp - deriveProgression(before, catalog, now).xp,
  );
}
