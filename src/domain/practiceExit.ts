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
    // An ended drill's clock is its immutable checkpoint time.
    last: live.remaining > 0 ? Math.max(live.last, now) : live.last,
  };
}

export function discardPracticeSession(data: AppData, sessionId: string): AppData {
  return data.active?.id === sessionId ? { ...data, active: null } : data;
}
