import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import type { Active } from "../domain/model";
import {
  createPracticeStartCountdown,
  samePreparedPractice,
  type PracticeStartCountdownState,
} from "../domain/practiceStartCountdown";
import { usePracticeCountdownFeedback } from "./usePracticeCountdownFeedback";

export function usePracticeStartCountdown({
  active,
  current,
  navigation,
  onComplete,
}: {
  active: Active | null;
  current: () => Active | null;
  navigation: {
    isFocused: () => boolean;
    addListener: (event: string, callback: () => void) => () => void;
  };
  onComplete: (expected: Active) => void;
}) {
  const focused = useIsFocused();
  const foreground = useRef(AppState.currentState === "active");
  const routeFocused = useRef(focused);
  routeFocused.current = focused;
  const latest = useRef({ current, onComplete, navigation });
  latest.current = { current, onComplete, navigation };
  const [countdown, setCountdown] = useState<PracticeStartCountdownState | null>(null);
  const [busy, setBusy] = useState(false);
  const visible = useRef<PracticeStartCountdownState | null>(null);
  const feedback = usePracticeCountdownFeedback(
    (state, expected) =>
      visible.current?.token === state.token &&
      visible.current.digit === state.digit &&
      foreground.current &&
      AppState.currentState === "active" &&
      routeFocused.current &&
      latest.current.navigation.isFocused() &&
      samePreparedPractice(latest.current.current(), expected),
    (expected) =>
      foreground.current &&
      AppState.currentState === "active" &&
      routeFocused.current &&
      latest.current.navigation.isFocused() &&
      samePreparedPractice(latest.current.current(), expected),
  );
  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;
  const controller = useRef<ReturnType<typeof createPracticeStartCountdown> | null>(null);
  if (!controller.current)
    controller.current = createPracticeStartCountdown({
      canContinue: (expected) =>
        foreground.current &&
        AppState.currentState === "active" &&
        routeFocused.current &&
        latest.current.navigation.isFocused() &&
        samePreparedPractice(latest.current.current(), expected),
      show: (state) => {
        visible.current = state;
        setCountdown(state);
      },
      prepare: (token, expected) => feedbackRef.current.prepare(token, expected),
      activity: setBusy,
      pulse: (state, expected) => feedbackRef.current.pulse(state, expected),
      stop: () => feedbackRef.current.stop(),
      complete: (expected) => latest.current.onComplete(expected),
    });
  const clock = controller.current;
  useEffect(() => {
    clock.activate();
    visible.current = null;
    setCountdown(null);
    setBusy(false);
    const app = AppState.addEventListener("change", (state) => {
      foreground.current = state === "active";
      if (!foreground.current) clock.cancel();
    });
    const blur = navigation.addListener("blur", () => {
      routeFocused.current = false;
      clock.cancel();
    });
    const focus = navigation.addListener("focus", () => {
      routeFocused.current = true;
    });
    return () => {
      app.remove();
      blur();
      focus();
      clock.dispose();
    };
  }, [clock, navigation]);
  useEffect(() => {
    clock.reconcile();
  }, [active, focused, clock]);
  const begin = useCallback((expected: Active) => clock.begin(expected), [clock]);
  const cancel = useCallback((token?: number) => clock.cancel(token), [clock]);
  const presented = useCallback(
    (state: PracticeStartCountdownState) => clock.presented(state),
    [clock],
  );
  return { countdown, busy, begin, cancel, presented };
}
