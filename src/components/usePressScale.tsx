import { forwardRef, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  type PressableProps,
} from "react-native";

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Press feedback follows the current gesture; cancellation never leaves a control compressed. */
export function usePressScale(disabled = false, motionPreference?: boolean) {
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const mounted = useRef(true);
  const reducedMotion = useRef(true);
  const blocked = useRef(disabled);
  blocked.current = disabled;
  const reset = () => {
    if (mounted.current) setPressed(false);
    scale.stopAnimation();
    scale.setValue(1);
  };

  useEffect(() => {
    if (motionPreference !== undefined) {
      reducedMotion.current = motionPreference;
      if (motionPreference) reset();
      return;
    }
    let current = true;
    let changed = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (current && !changed) reducedMotion.current = enabled;
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        changed = true;
        reducedMotion.current = enabled;
        if (enabled) reset();
      },
    );
    return () => {
      current = false;
      subscription.remove();
    };
  }, [motionPreference, scale]);

  useEffect(() => {
    if (disabled) reset();
  }, [disabled, scale]);
  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") reset();
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      reset();
    };
  }, [scale]);

  const animate = (pressed: boolean) => {
    if (!mounted.current) return;
    setPressed(pressed && !blocked.current);
    scale.stopAnimation();
    if (blocked.current || reducedMotion.current || AppState.currentState !== "active") {
      scale.setValue(1);
      return;
    }
    Animated.timing(scale, {
      toValue: pressed ? 0.97 : 1,
      duration: 150,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    }).start();
  };
  return {
    scale,
    pressed,
    onPressIn: () => animate(true),
    onPressOut: () => animate(false),
    onBlur: reset,
  };
}

/** Reuses the press gesture without adding a layout wrapper or delaying the action. */
export const ScalePressable = forwardRef<
  React.ComponentRef<typeof Pressable>,
  PressableProps & { reducedMotion?: boolean }
>(function ScalePressable(
  { style, onPressIn, onPressOut, onBlur, disabled, reducedMotion, ...props },
  ref,
) {
  const press = usePressScale(!!disabled, reducedMotion);
  const resolved =
    typeof style === "function" ? style({ pressed: press.pressed }) : style;
  const transform = StyleSheet.flatten(resolved)?.transform;
  return (
    <AnimatedPressable
      {...props}
      ref={ref}
      disabled={disabled}
      onPressIn={(event) => {
        press.onPressIn();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        press.onPressOut();
        onPressOut?.(event);
      }}
      onBlur={(event) => {
        press.onBlur();
        onBlur?.(event);
      }}
      style={[
        resolved,
        {
          // Keep a caller's CSS transform intact; native transforms use arrays.
          transform:
            typeof transform === "string"
              ? transform
              : [...(transform ?? []), { scale: press.scale }],
        },
      ]}
    />
  );
});
