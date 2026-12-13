import type { PracticeCountdownVoice } from "./practiceCountdownFeedback";

/** Prime each native output path while muted, then pause and rewind before it can
 * become audible. Readiness never queues a late timer beep. */
export function preparePracticeTimerVoices(
  voices: PracticeCountdownVoice[],
  options: {
    configure: () => Promise<void>;
    valid: (voice?: PracticeCountdownVoice) => boolean;
    now?: () => number;
    schedule?: (callback: () => void, ms: number) => unknown;
    clear?: (handle: unknown) => void;
    timeout?: number;
  },
) {
  const schedule = options.schedule ?? ((callback, ms) => setTimeout(callback, ms));
  const clear =
    options.clear ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  const now = options.now ?? Date.now;
  const deadline = now() + (options.timeout ?? 3000);
  let cancelled = false;
  const waiters = new Set<() => void>();
  const valid = (voice?: PracticeCountdownVoice) => !cancelled && options.valid(voice);
  function bounded(subscribe: (finish: (ready: boolean) => void) => (() => void) | void) {
    return new Promise<boolean>((resolve) => {
      let done = false,
        cleanup: (() => void) | void;
      const finish = (ready: boolean) => {
        if (done) return;
        done = true;
        clear(timer);
        waiters.delete(cancel);
        try {
          cleanup?.();
        } catch {}
        resolve(ready && valid());
      };
      const cancel = () => finish(false);
      waiters.add(cancel);
      const timer = schedule(cancel, Math.max(0, deadline - now()));
      try {
        cleanup = subscribe(finish);
        if (done) cleanup?.();
      } catch {
        finish(false);
      }
    });
  }
  const promise = (async () => {
    const configured = await bounded((finish) => {
      void Promise.resolve()
        .then(options.configure)
        .then(
          () => finish(true),
          () => finish(false),
        );
    });
    if (!configured || !valid()) return voices.map(() => false);
    return Promise.all(
      voices.map(async (voice) => {
        const loaded = await bounded((finish) => {
          const check = (status = voice.currentStatus) => {
            if (status?.error) finish(false);
            else if (voice.isLoaded || status?.isLoaded) finish(true);
          };
          const subscription = voice.addListener("playbackStatusUpdate", check);
          check();
          return () => subscription.remove();
        });
        if (!loaded || !valid(voice)) return false;
        voice.volume = 0;
        const warmed = await bounded((finish) => {
          const subscription = voice.addListener("playbackStatusUpdate", (status) => {
            if (status.error) finish(false);
            else if (status.playing || status.didJustFinish) finish(true);
          });
          try {
            voice.play();
            if (voice.playing) finish(true);
          } catch {
            subscription.remove();
            throw Error("Audio route unavailable");
          }
          return () => subscription.remove();
        });
        if (!valid(voice)) return false;
        try {
          voice.pause();
        } catch {
          return false;
        }
        if (!warmed) return false;
        const rewound = await bounded((finish) => {
          void voice.seekTo(0, 0, 0).then(
            () => finish(true),
            () => finish(false),
          );
        });
        if (!rewound || !valid(voice)) return false;
        voice.volume = 1;
        return true;
      }),
    );
  })().catch(() => voices.map(() => false));
  return {
    promise,
    cancel() {
      cancelled = true;
      [...waiters].forEach((cancel) => cancel());
    },
  };
}
