import { gradedShotTechnique } from "./shotTechnique";
import { createTechniqueScoreRevealGate } from "./techniqueScoreReveal";

/** A short reading beat begins after the completed progress has been presented. */
export const ANALYSIS_COMPLETE_HOLD_MS = 1100;
export const ANALYSIS_PROGRESS_PERCENT_PER_SECOND = 10;
const PROGRESS_TICK_MS = 50;

/** Conservative time to finish from the displayed integer percentage, at the shared pace. */
export function analysisFinishDuration(fromPercent: number) {
  const from = Number.isFinite(fromPercent) ? Math.max(0, Math.min(100, fromPercent)) : 0;
  return (
    Math.ceil(
      (((100 - from) / ANALYSIS_PROGRESS_PERCENT_PER_SECOND) * 1000) / PROGRESS_TICK_MS,
    ) * PROGRESS_TICK_MS
  );
}
export const ANALYSIS_PENDING_LIMIT = 94;
export type AnalysisProgressState = {
  ticket: number;
  phase: "processing" | "finishing" | "complete" | "reveal";
  stage: "preparing" | "checking" | "feedback";
  percent: number;
  videoReady: boolean;
  score: number | null;
};
type Clock = {
  now: () => number;
  every: (callback: () => void, ms: number) => unknown;
  after: (callback: () => void, ms: number) => unknown;
  clearEvery: (timer: unknown) => void;
  clearAfter: (timer: unknown) => void;
};
const clock: Clock = {
  now: Date.now,
  every: (callback, ms) => setInterval(callback, ms),
  after: (callback, ms) => setTimeout(callback, ms),
  clearEvery: (timer) => clearInterval(timer as ReturnType<typeof setInterval>),
  clearAfter: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

/** One operation owns progress, the completed reading beat, and the score reveal. */
export function createAnalysisProgressFlow(
  onChange: (state: AnalysisProgressState | null) => void,
  time: Clock = clock,
) {
  const reveal = createTechniqueScoreRevealGate();
  let generation = 0;
  let state: AnalysisProgressState | null = null;
  let interval: unknown = null;
  let hold: unknown = null;
  let removeAbort: (() => void) | null = null;
  let validContext: () => boolean = () => false;
  let lastTickAt = 0;
  let position = 2;
  let presented = false;
  let revealTicket = 0;
  function clearTimers() {
    if (interval !== null) time.clearEvery(interval);
    if (hold !== null) time.clearAfter(hold);
    interval = hold = null;
  }
  function cancel(ticket?: number, emit = true) {
    if (ticket !== undefined && state?.ticket !== ticket) return;
    generation++;
    clearTimers();
    removeAbort?.();
    removeAbort = null;
    reveal.cancel();
    state = null;
    if (emit) onChange(null);
  }
  function current(ticket: number) {
    if (!state || state.ticket !== ticket) return false;
    if (!validContext()) {
      cancel(ticket);
      return false;
    }
    return true;
  }
  function publish(next: AnalysisProgressState) {
    state = next;
    onChange(next);
  }
  return {
    begin(options: { signal: AbortSignal; isCurrent: () => boolean }) {
      cancel(undefined, false);
      const ticket = ++generation;
      if (options.signal.aborted || !options.isCurrent()) {
        onChange(null);
        return ticket;
      }
      validContext = () => !options.signal.aborted && options.isCurrent();
      lastTickAt = time.now();
      position = 2;
      presented = false;
      revealTicket = reveal.begin();
      const abort = () => cancel(ticket);
      options.signal.addEventListener("abort", abort, { once: true });
      removeAbort = () => options.signal.removeEventListener("abort", abort);
      publish({
        ticket,
        phase: "processing",
        stage: "preparing",
        percent: 2,
        videoReady: false,
        score: null,
      });
      // One clock owns every phase. A paused cap never banks time or fractions
      // for a later jump; a delayed callback also cannot rush to catch up.
      interval = time.every(() => {
        if (!current(ticket)) return;
        const now = time.now();
        const elapsed = Math.min(PROGRESS_TICK_MS, Math.max(0, now - lastTickAt));
        lastTickAt = now;
        const cap =
          state!.phase === "finishing"
            ? 100
            : state!.videoReady
              ? ANALYSIS_PENDING_LIMIT
              : 14;
        position = Math.min(
          cap,
          position + (ANALYSIS_PROGRESS_PERCENT_PER_SECOND * elapsed) / 1000,
        );
        const percent = Math.floor(position);
        if (state!.phase === "finishing" && percent >= 100) {
          time.clearEvery(interval);
          interval = null;
          publish({ ...state!, phase: "complete", percent: 100 });
        } else if (percent !== state!.percent) publish({ ...state!, percent });
      }, PROGRESS_TICK_MS);
      return ticket;
    },
    videoReady(ticket: number) {
      if (!current(ticket) || state!.phase !== "processing") return;
      publish({
        ...state!,
        videoReady: true,
        stage: "checking",
      });
    },
    accept(ticket: number, review: unknown, duration: number) {
      if (
        !current(ticket) ||
        state!.phase !== "processing" ||
        !gradedShotTechnique(review, duration)
      )
        return false;
      const score = reveal.complete(revealTicket, review, duration);
      if (score === null) return false;
      // Accepted feedback changes the truthful cap, never the clock or its pace.
      publish({
        ...state!,
        phase: "finishing",
        stage: "feedback",
        videoReady: true,
        score,
      });
      return true;
    },
    /** Called after 100%'s keyed layout and two presentation frames, not on receipt. */
    presented(ticket: number) {
      if (!current(ticket) || state!.phase !== "complete" || presented) return;
      presented = true;
      hold = time.after(() => {
        hold = null;
        if (!current(ticket) || state!.phase !== "complete") return;
        publish({ ...state!, phase: "reveal" });
      }, ANALYSIS_COMPLETE_HOLD_MS);
    },
    finish(ticket: number) {
      if (current(ticket) && state!.phase === "reveal") cancel(ticket);
    },
    cancel,
    dispose() {
      cancel(undefined, false);
    },
  };
}
