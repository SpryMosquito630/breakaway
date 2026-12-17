import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, Platform, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { getPalette } from "../theme/palette";

const C = getPalette("dark");
const FOOTBALL_ART = require("../../assets/analysis/football-scanner-v1.png");
export const ANALYSIS_SCAN_LEG_MS = 1600;
const TRAIL_BANDS = 8;

/** Compact football scan: only native transforms/opacity animate; the GPT-generated artwork stays static. */
export function AnalysisScanner({
  width,
  height,
  active,
  reducedMotion,
}: {
  width: number;
  height: number;
  active: boolean;
  reducedMotion: boolean;
}) {
  const scan = useRef(new Animated.Value(1)).current;
  const upTrail = useRef(new Animated.Value(1)).current;
  const downTrail = useRef(new Animated.Value(0)).current;
  const twinkle = useRef(new Animated.Value(0)).current;
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  useEffect(() => {
    const listener = AppState.addEventListener("change", (next) =>
      setForeground(next === "active"),
    );
    return () => listener.remove();
  }, []);
  useEffect(() => {
    scan.setValue(active && !reducedMotion ? 1 : 0.5);
    upTrail.setValue(1);
    downTrail.setValue(0);
    twinkle.setValue(0);
    if (!active || reducedMotion || !foreground) return;
    const timing = (
      value: Animated.Value,
      toValue: number,
      duration: number,
      easing = Easing.linear,
    ) =>
      Animated.timing(value, {
        toValue,
        duration,
        easing,
        useNativeDriver: Platform.OS !== "web",
      });
    const sweep = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          timing(scan, 0, ANALYSIS_SCAN_LEG_MS, Easing.inOut(Easing.cubic)),
          timing(upTrail, 1, 180),
          timing(downTrail, 0, 180),
        ]),
        Animated.parallel([
          timing(scan, 1, ANALYSIS_SCAN_LEG_MS, Easing.inOut(Easing.cubic)),
          timing(upTrail, 0, 180),
          timing(downTrail, 1, 180),
        ]),
      ]),
    );
    const sparkles = Animated.loop(timing(twinkle, 1, ANALYSIS_SCAN_LEG_MS * 2));
    sweep.start();
    sparkles.start();
    return () => {
      sweep.stop();
      sparkles.stop();
    };
  }, [scan, upTrail, downTrail, twinkle, active, reducedMotion, foreground]);
  const trailHeight = height * 0.18;
  const bandHeight = trailHeight / TRAIL_BANDS;
  const trail = (above: boolean) =>
    Array.from({ length: TRAIL_BANDS }, (_, index) => (
      <View
        key={index}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: above ? -(index + 1) * bandHeight : 2 + index * bandHeight,
          height: bandHeight + 0.5,
          backgroundColor: C.lime,
          opacity: 0.18 * Math.pow(1 - index / TRAIL_BANDS, 2),
        }}
      />
    ));
  const sparkle = (side: "left" | "right") => {
    const left = side === "left";
    const opacity =
      reducedMotion || !active
        ? 0.18
        : twinkle.interpolate({
            inputRange: left ? [0, 0.1, 0.23, 0.4, 1] : [0, 0.43, 0.6, 0.8, 1],
            outputRange: [0.12, 0.12, 0.75, 0.12, 0.12],
          });
    const scale =
      reducedMotion || !active
        ? 1
        : twinkle.interpolate({
            inputRange: left ? [0, 0.1, 0.23, 0.4, 1] : [0, 0.43, 0.6, 0.8, 1],
            outputRange: [0.8, 0.8, 1.08, 0.8, 0.8],
          });
    return (
      <Animated.View
        testID={`analysis-scanner-twinkle-${side}`}
        style={{
          position: "absolute",
          left: left ? width * 0.025 : width * 0.9,
          top: left ? height * 0.23 : height * 0.68,
          width: left ? 13 : 7,
          height: left ? 13 : 7,
          opacity,
          transform: [{ scale }, { rotate: "45deg" }],
        }}
      >
        <View style={{ flex: 1, backgroundColor: C.lime, borderRadius: left ? 3 : 1 }} />
      </Animated.View>
    );
  };
  return (
    <View
      testID="analysis-football-scanner"
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height }}
    >
      <Image
        testID="analysis-scanner-art"
        source={FOOTBALL_ART}
        contentFit="contain"
        transition={0}
        style={{ width: "100%", height: "100%" }}
      />
      {sparkle("left")}
      {sparkle("right")}
      <View style={styles.scanClip}>
        <Animated.View
          testID="analysis-scan-line"
          style={{
            position: "absolute",
            left: width * 0.16,
            right: width * 0.16,
            top: 0,
            height: 2,
            transform: [
              {
                translateY: scan.interpolate({
                  inputRange: [0, 1],
                  outputRange: [height * 0.18, height * 0.85],
                }),
              },
            ],
          }}
        >
          <Animated.View style={{ opacity: upTrail }}>{trail(false)}</Animated.View>
          <Animated.View style={{ opacity: downTrail }}>{trail(true)}</Animated.View>
          <View style={{ height: 2, borderRadius: 1, backgroundColor: C.lime }} />
        </Animated.View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  scanClip: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
});
