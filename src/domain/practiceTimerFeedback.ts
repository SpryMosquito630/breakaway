import type { Active, TimerSignal } from "./model";

export type TimerVoice = {
  isLoaded: boolean;
  play: () => void;
  pause: () => void;
  remove: () => void;
  addListener: (
    event: "playbackStatusUpdate",
    callback: (status: {
      isLoaded?: boolean;
      didJustFinish?: boolean;
      error?: string | null;
    }) => void,
  ) => { remove: () => void };
};
const segmentKey = (active: Active) =>
  `${active.id}:${active.index}:${active.ids[active.index]}:${active.duration}:${active.results?.length ?? 0}:${active.snapshots?.[active.ids[active.index]]?.difficulty ?? 1}:${active.setClock?.index ?? 0}:${active.setClock?.phase ?? "work"}`;

/** Four preloaded, zero-position one-shot voices per segment. Cue playback never seeks
 * or awaits readiness. Only an already-started finish may outlive its screen, bounded. */
export function createPracticeTimerFeedback(options: {
  create: () => TimerVoice[];
  configure: () => Promise<void>;
  foreground: () => boolean;
  subscribeInactive: (callback: () => void) => () => void;
  finishHaptic: () => void;
  schedule?: (callback: () => void, milliseconds: number) => unknown;
  clear?: (handle: unknown) => void;
}) {
  const schedule = options.schedule ?? ((callback, ms) => setTimeout(callback, ms));
  const clear =
    options.clear ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  type Voice = {
    player: TimerVoice;
    ready: boolean;
    played: boolean;
    finished: boolean;
    release: () => void;
    timer?: unknown;
  };
  let pool: {
    key: string;
    voices: Voice[];
    running: boolean;
    phase: Active["phase"];
    snapshots: Active["snapshots"];
  } | null = null;
  let disposed = false,
    configured = false;
  const detached = new Set<Voice>();
  let unsubscribe: (() => void) | undefined;
  const safe = (work: () => void) => {
    try {
      work();
    } catch {}
  };
  const release = (voice: Voice) => {
    if (voice.finished) return;
    voice.finished = true;
    if (voice.timer !== undefined) clear(voice.timer);
    voice.release();
    safe(() => voice.player.pause());
    safe(() => voice.player.remove());
    detached.delete(voice);
    if (disposed && detached.size === 0) {
      unsubscribe?.();
      unsubscribe = undefined;
    }
  };
  const retire = () => {
    const previous = pool;
    pool = null;
    const finish = previous?.voices[3];
    // Register the survivor first, so releasing countdown voices cannot remove
    // its background listener during immediate recap unmount.
    if (finish?.played && !finish.finished && options.foreground()) detached.add(finish);
    previous?.voices.forEach((voice, index) => {
      if (index !== 3 || !detached.has(voice)) release(voice);
    });
  };
  const cancel = () => {
    const previous = pool;
    pool = null;
    previous?.voices.forEach(release);
    [...detached].forEach(release);
  };
  return {
    activate() {
      disposed = false;
      unsubscribe ??= options.subscribeInactive(cancel);
      void options
        .configure()
        .then(() => {
          if (disposed) return;
          configured = true;
          pool?.voices.forEach((voice) => {
            voice.ready = voice.player.isLoaded;
          });
        })
        .catch(() => {});
    },
    sync(active: Active | null) {
      if (disposed) return;
      if (!active) {
        retire();
        return;
      }
      const key = segmentKey(active);
      if (
        pool?.key === key &&
        pool.snapshots === active.snapshots &&
        !(active.phase === "setup" && pool.phase === "timer")
      ) {
        pool.running = active.running;
        pool.phase = active.phase;
        if (!active.running)
          pool.voices.slice(0, 3).forEach((voice) => {
            if (voice.played) safe(() => voice.player.pause());
          });
        return;
      }
      retire();
      let players: TimerVoice[] = [];
      try {
        players = options.create();
      } catch {
        return;
      }
      const current = {
        key,
        voices: [] as Voice[],
        running: active.running,
        phase: active.phase,
        snapshots: active.snapshots,
      };
      pool = current;
      current.voices = players.map((player, index) => {
        let listener: { remove: () => void } | undefined;
        const voice: Voice = {
          player,
          ready: configured && player.isLoaded,
          played: false,
          finished: false,
          release: () => listener?.remove(),
        };
        try {
          listener = player.addListener("playbackStatusUpdate", (status) => {
            if (voice.finished) return;
            if (status.error || (index === 3 && status.didJustFinish)) release(voice);
            else if (!disposed && pool === current && configured)
              voice.ready = player.isLoaded || status.isLoaded === true;
          });
        } catch {
          release(voice);
        }
        return voice;
      });
    },
    play(signal: TimerSignal, expected: Active, next: Active) {
      if (
        disposed ||
        !options.foreground() ||
        !pool?.running ||
        pool.key !== segmentKey(expected) ||
        pool.snapshots !== expected.snapshots
      )
        return;
      const index =
        signal === "finish"
          ? 3
          : signal === "countdown"
            ? 3 - Math.ceil(next.setClock?.remaining ?? next.remaining)
            : -1;
      const voice = pool.voices[index];
      if (index < 0 || !voice || voice.played || voice.finished) return;
      voice.played = true;
      if (signal === "finish") options.finishHaptic();
      if (!voice.ready) {
        release(voice);
        return;
      }
      try {
        voice.player.play();
      } catch {
        release(voice);
        return;
      }
      // End status normally releases this voice after the 0.42s asset. The bound
      // also releases it if the native backend never sends its terminal status.
      if (signal === "finish" && !voice.finished)
        voice.timer = schedule(() => release(voice), 1200);
    },
    dispose() {
      disposed = true;
      retire();
      if (!detached.size) {
        unsubscribe?.();
        unsubscribe = undefined;
      }
    },
  };
}
