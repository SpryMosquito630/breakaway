import { useEffect, useMemo } from "react";
import { AppState } from "react-native";
import { createAudioPlayer, preload, setAudioModeAsync } from "expo-audio";
import {
  createPracticeTimerFeedback,
  type TimerVoice,
} from "../domain/practiceTimerFeedback";
import { haptic } from "../utils/haptics";

const beep = require("../../assets/audio/warning.wav");
const end = require("../../assets/audio/finish.wav");
export function usePracticeTimerFeedback() {
  const feedback = useMemo(
    () =>
      createPracticeTimerFeedback({
        create: () => {
          const voices: TimerVoice[] = [];
          try {
            for (const source of [beep, beep, beep, end])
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
        configure: () =>
          setAudioModeAsync({
            playsInSilentMode: true,
            shouldPlayInBackground: false,
            allowsRecording: false,
          }),
        foreground: () => AppState.currentState === "active",
        subscribeInactive: (callback) => {
          const subscription = AppState.addEventListener("change", (state) => {
            if (state !== "active") callback();
          });
          return () => subscription.remove();
        },
        finishHaptic: () => haptic("success"),
      }),
    [],
  );
  useEffect(() => {
    feedback.activate();
    void preload(beep).catch(() => {});
    void preload(end).catch(() => {});
    return () => feedback.dispose();
  }, [feedback]);
  return feedback;
}
