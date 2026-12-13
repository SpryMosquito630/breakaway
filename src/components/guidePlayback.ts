type PlaybackState = {
  position: number;
  playing: boolean;
  complete: boolean;
};

type PlaybackDriver = {
  start: (position: number, finish: (finished: boolean) => void) => void;
  stop: (acknowledge?: (position: number) => void) => void;
  reset: () => void;
  onChange: (state: PlaybackState) => void;
};

/** Own native callbacks, including the gap between requesting and acknowledging a stop. */
export function createGuidePlayback(driver: PlaybackDriver) {
  let revision = 0;
  let disposed = false;
  let phase: "idle" | "playing" | "stopping" = "idle";
  let position = 0;
  let playing = false;
  let complete = false;
  const publish = () => driver.onChange({ position, playing, complete });

  const start = () => {
    if (position >= 0.999) {
      driver.reset();
      position = 0;
    }
    const current = ++revision;
    phase = "playing";
    complete = false;
    publish();
    driver.start(position, (finished) => {
      if (disposed || revision !== current || phase !== "playing" || !finished) return;
      phase = "idle";
      position = 1;
      playing = false;
      complete = true;
      publish();
    });
  };

  return {
    get playing() {
      return playing;
    },
    activate() {
      disposed = false;
    },
    play() {
      if (disposed || playing) return;
      playing = true;
      if (phase === "stopping") {
        // Keep the latest intent, but resume only from acknowledged native progress.
        publish();
      } else {
        start();
      }
    },
    pause() {
      if (disposed) return;
      playing = false;
      publish();
      if (phase !== "playing") return;
      const current = ++revision;
      phase = "stopping";
      driver.stop((value) => {
        if (disposed || revision !== current || phase !== "stopping") return;
        position = Math.max(0, Math.min(1, value));
        phase = "idle";
        if (playing) start();
        else publish();
      });
    },
    reset() {
      if (disposed) return;
      revision += 1;
      phase = "idle";
      position = 0;
      playing = false;
      complete = false;
      driver.stop();
      driver.reset();
      publish();
    },
    dispose() {
      disposed = true;
      revision += 1;
      phase = "idle";
      playing = false;
      driver.stop();
    },
  };
}
