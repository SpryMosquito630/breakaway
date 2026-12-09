import { useLayoutEffect, useMemo } from "react";
import { Animated, AppState, Easing, Platform } from "react-native";
import type { FlowStep } from "../domain/onboardingFlow";

// Editorial scenes may enter as one group; reading never waits for a stagger.
const entranceSteps = new Set<FlowStep>([
  "planComparison",
  "comparison",
  "assessment",
  "strengths",
  "growth",
  "fuel",
]);

/** Each scene owns its values; outgoing scenes keep their frozen entrance frame. */
export function useOnboardingEntrance(
  step: FlowStep,
  focused: boolean,
  reducedMotion: boolean,
) {
  const enters = entranceSteps.has(step);
  const value = useMemo(
    () => new Animated.Value(enters && !reducedMotion ? 0 : 1),
    [step],
  );
  const values = useMemo(() => Array.from({ length: 10 }, () => value), [value]);
  useLayoutEffect(() => {
    const settle = () => {
      value.stopAnimation();
      value.setValue(1);
    };
    if (!enters || reducedMotion || !focused || AppState.currentState !== "active") {
      settle();
      return;
    }
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: 220,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    animation.start();
    const state = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        animation.stop();
        settle();
      }
    });
    return () => {
      state.remove();
      animation.stop();
    };
  }, [step, value, enters, focused, reducedMotion]);
  return values;
}

export function entranceStyle(value: Animated.Value, distance = 8) {
  return {
    opacity: value,
    transform: [
      {
        translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }),
      },
    ],
  };
}

export function growingBarStyle(value: Animated.Value) {
  return {
    opacity: value.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
      { scaleY: value.interpolate({ inputRange: [0, 1], outputRange: [0.04, 1] }) },
    ],
  };
}

/** Labels travel with the rising top edge without inheriting the fill's scale. */
export function barLabelStyle(value: Animated.Value, height: number) {
  return {
    opacity: value.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
    transform: [
      {
        translateY: value.interpolate({
          inputRange: [0, 1],
          outputRange: [height / 2 + 10, 0],
        }),
      },
    ],
  };
}
