import type { Active } from "./model";
import type { PracticeStartCountdownState } from "./practiceStartCountdown";

type VoiceStatus = {
  isLoaded?: boolean;
  playing?: boolean;
  didJustFinish?: boolean;
  error?: string | null;
};
export type PracticeCountdownVoice = {
  isLoaded: boolean;
  playing: boolean;
  volume: number;
  currentStatus?: VoiceStatus;
  addListener: (
    event: "playbackStatusUpdate",
    callback: (status: VoiceStatus) => void,
  ) => { remove: () => void };
  pause: () => void;
  seekTo: (seconds: number, before?: number, after?: number) => Promise<void>;
  play: () => void;
  remove: () => void;
};

/** Each attempt owns three loaded, rewound one-shot voices; presentation never seeks. */
export function createPracticeCountdownFeedback(
  createVoices: () => PracticeCountdownVoice[],
  options: {
    canPrepare: (expected: Active) => boolean;
    canPlay: (state: PracticeStartCountdownState, expected: Active) => boolean;
    haptic: () => void;
    configure?: () => Promise<void>;
    now?: () => number;
    schedule?: (callback: () => void, milliseconds: number) => unknown;
    clear?: (handle: unknown) => void;
    preparationTimeout?: number;
  },
) {
  const now = options.now ?? Date.now;
  const schedule =
    options.schedule ?? ((callback, milliseconds) => setTimeout(callback, milliseconds));
  const clear =
    options.clear ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let disposed = true,
    highestToken = -1;
  type Attempt = {
    token: number;
    expected: Active;
    voices: PracticeCountdownVoice[];
    ready: boolean[];
    prepared: boolean;
    waiters: Set<() => void>;
    seen: Set<number>;
    deadline: number;
  };
  let current: Attempt | null = null;
  function valid(attempt: Attempt) {
    return !disposed && current === attempt && options.canPrepare(attempt.expected);
  }
  function safe(action: () => void) {
    try {
      action();
    } catch {
      /* Audio availability never blocks practice. */
    }
  }
  function release(attempt: Attempt) {
    [...attempt.waiters].forEach((cancel) => cancel());
    attempt.voices.forEach((voice) => {
      safe(() => voice.pause());
      safe(() => voice.remove());
    });
  }
  function stop() {
    const old = current;
    current = null;
    if (old) release(old);
  }
  function bounded(
    attempt: Attempt,
    subscribe: (finish: (success: boolean) => void) => (() => void) | void,
  ) {
    return new Promise<boolean>((resolve) => {
      let settled = false,
        cleanup: (() => void) | void,
        timer: unknown;
      const finish = (success: boolean) => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) clear(timer);
        cleanup?.();
        attempt.waiters.delete(cancel);
        resolve(success);
      };
      const cancel = () => finish(false);
      attempt.waiters.add(cancel);
      // This is an error-recovery deadline, never an audiovisual timing offset.
      timer = schedule(cancel, Math.max(0, attempt.deadline - now()));
      try {
        cleanup = subscribe(finish);
        if (settled) cleanup?.();
      } catch {
        finish(false);
      }
    });
  }
  const loaded = (attempt: Attempt, voice: PracticeCountdownVoice) =>
    bounded(attempt, (finish) => {
      const check = (status = voice.currentStatus) => {
        if (status?.error) finish(false);
        else if (voice.isLoaded || status?.isLoaded) finish(true);
      };
      const subscription = voice.addListener("playbackStatusUpdate", check);
      check();
      return () => subscription.remove();
    });
  async function prepare(token: number, expected: Active) {
    if (disposed || token <= highestToken || !options.canPrepare(expected)) return false;
    highestToken = token;
    stop();
    const attempt: Attempt = {
      token,
      expected,
      voices: [],
      ready: [],
      prepared: false,
      waiters: new Set(),
      seen: new Set(),
      deadline: now() + (options.preparationTimeout ?? 3000),
    };
    current = attempt;
    try {
      if (options.configure) {
        const configured = await bounded(attempt, (finish) => {
          void options.configure!().then(
            () => finish(true),
            () => finish(false),
          );
        });
        if (!valid(attempt)) return false;
        if (!configured) {
          attempt.prepared = true;
          return true;
        }
      }
      attempt.voices = createVoices();
      const available = await Promise.all(
        attempt.voices.map((voice) => loaded(attempt, voice)),
      );
      if (!valid(attempt)) return false;
      const warmVoice = attempt.voices.find((_, index) => available[index]);
      let warmed = false;
      if (warmVoice) {
        warmVoice.volume = 0;
        const warming = bounded(attempt, (finish) => {
          const subscription = warmVoice.addListener("playbackStatusUpdate", (status) => {
            if (status.error) finish(false);
            else if (status.playing || status.didJustFinish) finish(true);
          });
          try {
            warmVoice.play();
            if (warmVoice.playing) finish(true);
          } catch (error) {
            subscription.remove();
            throw error;
          }
          return () => subscription.remove();
        });
        warmed = await warming;
        if (!valid(attempt)) return false;
        safe(() => warmVoice.pause());
      }
      attempt.ready = await Promise.all(
        attempt.voices.map((voice, index) =>
          available[index] && warmed
            ? bounded(attempt, (finish) => {
                void voice.seekTo(0, 0, 0).then(
                  () => finish(true),
                  () => finish(false),
                );
              })
            : Promise.resolve(false),
        ),
      );
      if (!valid(attempt)) return false;
      attempt.voices.forEach((voice) => {
        safe(() => {
          voice.volume = 1;
        });
      });
    } catch {
      // Missing/failed audio falls back to the same visual countdown and haptics.
      attempt.ready = [];
    }
    if (!valid(attempt)) return false;
    attempt.prepared = true;
    return true;
  }
  return {
    activate() {
      disposed = false;
    },
    prepare,
    pulse(state: PracticeStartCountdownState, expected: Active) {
      const attempt = current;
      if (
        !attempt ||
        !valid(attempt) ||
        !attempt.prepared ||
        attempt.token !== state.token ||
        attempt.expected !== expected ||
        attempt.seen.has(state.digit) ||
        !options.canPlay(state, expected)
      )
        return;
      attempt.seen.add(state.digit);
      const index = 3 - state.digit;
      if (attempt.ready[index]) safe(() => attempt.voices[index].play());
      options.haptic();
    },
    stop,
    dispose() {
      disposed = true;
      stop();
    },
  };
}
