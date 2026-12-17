/** The recorded handoff presents the already prepared local plan. */
export const planBuildDuration = 10000;
export const planBuildQuarterCount = 4;
export const planBuildReadyHold = 500;
export const planBuildReducedDuration = 250;
export const planBuildStageCount = planBuildQuarterCount;
export type PlanBuildDetails = {
  profile: string;
  position: string;
  focus: string;
  setup: string;
  week: string;
  session: string;
};
/** Standard fastOutSlowIn: cubic-bezier(.4, 0, .2, 1), solved from elapsed x to eased y. */
export function planBuildQuarterEase(value: number) {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  let low = 0,
    high = 1;
  for (let iteration = 0; iteration < 24; iteration += 1) {
    const parameter = (low + high) / 2;
    const inverse = 1 - parameter;
    const x =
      3 * inverse * inverse * parameter * 0.4 +
      3 * inverse * parameter * parameter * 0.2 +
      parameter ** 3;
    if (x < value) low = parameter;
    else high = parameter;
  }
  const parameter = (low + high) / 2;
  return 3 * (1 - parameter) * parameter * parameter + parameter ** 3;
}
/** The same four calibrated quarters drive both the line and its numeric label. */
export function planBuildProgress(elapsed: number) {
  const time = Math.max(0, Math.min(planBuildDuration, elapsed));
  const quarterDuration = planBuildDuration / planBuildQuarterCount;
  const quarter = Math.min(planBuildQuarterCount - 1, Math.floor(time / quarterDuration));
  const local = (time - quarter * quarterDuration) / quarterDuration;
  const eased = planBuildQuarterEase(local);
  return (quarter + eased) / planBuildQuarterCount;
}
export function planBuildFrame(elapsed: number, reducedMotion = false) {
  const progress = reducedMotion ? 1 : planBuildProgress(elapsed);
  return {
    progress,
    percent: progress === 1 ? 100 : Math.min(99, Math.floor(progress * 100)),
    stage: Math.min(planBuildStageCount - 1, Math.floor(progress * planBuildStageCount)),
    completedItems: [1, 2, 4, 5][
      Math.min(planBuildQuarterCount - 1, Math.floor(progress * planBuildQuarterCount))
    ],
    ready: progress === 1,
  };
}
/** One owned clock drives all stages. Pausing earns no elapsed presentation time. */
export function createPlanBuildSequence({
  onFrame,
  onComplete,
  reducedMotion = false,
  now = Date.now,
  schedule = (callback, delay) => {
    const timer = setTimeout(callback, delay);
    return () => clearTimeout(timer);
  },
}: {
  onFrame: (frame: ReturnType<typeof planBuildFrame>) => void;
  onComplete: () => void;
  reducedMotion?: boolean;
  now?: () => number;
  schedule?: (callback: () => void, delay: number) => () => void;
}) {
  const total = reducedMotion
    ? planBuildReducedDuration
    : planBuildDuration + planBuildReadyHold;
  let elapsed = 0,
    startedAt = 0,
    generation = 0;
  let running = false,
    finished = false,
    disposed = false;
  let cancelTimer: (() => void) | undefined;
  const currentElapsed = () =>
    Math.min(total, elapsed + (running ? Math.max(0, now() - startedAt) : 0));
  const pause = () => {
    elapsed = currentElapsed();
    running = false;
    generation += 1;
    cancelTimer?.();
    cancelTimer = undefined;
  };
  return {
    get elapsed() {
      return currentElapsed();
    },
    start() {
      if (disposed || finished || running) return;
      running = true;
      startedAt = now();
      const ticket = ++generation;
      const tick = () => {
        if (disposed || finished || !running || ticket !== generation) return;
        const value = currentElapsed();
        onFrame(planBuildFrame(value, reducedMotion));
        if (value >= total) {
          finished = true;
          pause();
          onComplete();
          return;
        }
        const quarterDuration = planBuildDuration / planBuildQuarterCount;
        const untilBoundary =
          !reducedMotion && value < planBuildDuration
            ? Math.min(
                planBuildDuration,
                (Math.floor(value / quarterDuration) + 1) * quarterDuration,
              ) - value
            : total - value;
        const delay =
          reducedMotion || value >= planBuildDuration
            ? total - value
            : Math.min(16, untilBoundary);
        cancelTimer = schedule(tick, delay);
      };
      tick();
    },
    pause,
    dispose() {
      pause();
      disposed = true;
    },
  };
}
