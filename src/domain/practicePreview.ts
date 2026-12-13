import { initialData, makeSession, type Active, type AppData, type Drill } from "./model";

/** Deliberately has no media ID, account, storage, notification or ledger dependency. */
export const practicePreviewDrill: Drill = {
  id: "dev-five-second-preview",
  name: "5-second drill preview",
  skill: "Ball control",
  gear: [],
  space: "Small space",
  level: "New to training",
  cue: "Try gentle touches for five seconds, or watch the timer to test the flow.",
  steps: [
    "Start the drill.",
    "Watch the countdown and five-second timer.",
    "Finish to see the session recap.",
  ],
  tip: "This preview does not save practice or earn XP.",
  version: 1,
};

/** A separate lifetime per opening. No owner data or persistence adapter is accepted. */
export function createPracticePreviewStore(now = Date.now()) {
  const prepared = makeSession([practicePreviewDrill.id], 1, now, [practicePreviewDrill]);
  let data: AppData = {
    ...initialData(),
    onboarded: true,
    backgroundPractice: false,
    plan: [practicePreviewDrill.id],
    active: { ...prepared, id: `preview-${now}`, duration: 5, remaining: 5 },
  };
  const listeners = new Set<() => void>();
  const update = (change: (current: AppData) => AppData) => {
    data = { ...change(data), backgroundPractice: false };
    listeners.forEach((listener) => listener());
  };
  return {
    getSnapshot: () => data,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    update,
    checkpointActive(active: Active) {
      if (data.active?.id !== active.id || !data.active.running) return;
      update((current) => ({ ...current, active }));
    },
  };
}
