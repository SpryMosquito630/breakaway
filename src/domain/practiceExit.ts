import { type Active, type AppData } from "./model";
import { samePracticeBlock } from "./practiceActions";

/** Dialog callbacks may never resurrect a replaced, advanced or discarded session. */
export function keepPracticeTraining(
  live: Active | null,
  paused: Active,
  wasRunning: boolean,
  now = Date.now(),
): Active | null {
  if (!samePracticeBlock(live, paused)) return null;
  return {
    ...live,
    running: wasRunning && live.remaining > 0 && live.phase === "timer",
    last: Math.max(live.last, now),
  };
}

export function discardPracticeSession(data: AppData, sessionId: string): AppData {
  return data.active?.id === sessionId ? { ...data, active: null } : data;
}
