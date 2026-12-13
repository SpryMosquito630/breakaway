import { useEffect, useMemo, useRef } from "react";
import { createAudioPlayer, preload, setAudioModeAsync } from "expo-audio";
import type { Active } from "../domain/model";
import {
  createPracticeCountdownFeedback,
  type PracticeCountdownVoice,
} from "../domain/practiceCountdownFeedback";
import type { PracticeStartCountdownState } from "../domain/practiceStartCountdown";
import { haptic } from "../utils/haptics";

const source = require("../../assets/audio/warning.wav");
export function usePracticeCountdownFeedback(
  canPlay: (state: PracticeStartCountdownState, expected: Active) => boolean,
  canPrepare: (expected: Active) => boolean,
) {
  const audioMode = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef({ canPlay, canPrepare });
  latest.current = { canPlay, canPrepare };
  const feedback = useMemo(
    () =>
      createPracticeCountdownFeedback(
        () => {
          const voices: PracticeCountdownVoice[] = [];
          try {
            for (let index = 0; index < 3; index++)
              voices.push(createAudioPlayer(source, { keepAudioSessionActive: true }));
            return voices;
          } catch {
            voices.forEach((voice) => {
              try {
                voice.remove();
              } catch {}
            });
            return [];
          }
        },
        {
          canPlay: (state, expected) => latest.current.canPlay(state, expected),
          canPrepare: (expected) => latest.current.canPrepare(expected),
          haptic: () => haptic("light"),
          configure: () => audioMode.current,
        },
      ),
    [],
  );
  useEffect(() => {
    feedback.activate();
    audioMode.current = setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      allowsRecording: false,
    });
    void audioMode.current.catch(() => {});
    // Buffer on mount; per-attempt players are removed as soon as the sequence ends.
    void preload(source).catch(() => {});
    return () => feedback.dispose();
  }, [feedback]);
  return feedback;
}
