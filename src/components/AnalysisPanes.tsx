import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisCoachText } from "../i18n/analysisCoachCopy";
import { useTheme } from "../theme/ThemeProvider";
import { haptic } from "../utils/haptics";
import {
  ConcentricSegmentBackground,
  hasNativeConcentricCorners,
} from "./ConcentricBackground";

export type AnalysisPane = "new" | "reports";
const paneIndex = (pane: AnalysisPane) => (pane === "new" ? 0 : 1);

// Keep the landing pages mounted while a separate review workspace owns the player.
export function AnalysisPanes({
  pane,
  onChange,
  active,
  newClip,
  reports,
}: {
  pane: AnalysisPane;
  onChange: (pane: AnalysisPane) => void;
  active: boolean;
  newClip: ReactNode;
  reports: ReactNode;
}) {
  const { C, s, isDark } = useTheme();
  const { locale } = useLocale();
  const focused = useIsFocused();
  const selectedPane = useRef(pane);
  selectedPane.current = pane;
  const previousPane = useRef(pane);
  const [railWidth, setRailWidth] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [indicator] = useState(() => new Animated.Value(paneIndex(pane)));
  const [entrance] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let current = true;
    let changed = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (current && !changed) setReducedMotion(enabled);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        changed = true;
        setReducedMotion(enabled);
      },
    );
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  useLayoutEffect(() => {
    const changed = previousPane.current !== pane;
    previousPane.current = pane;
    const settle = () => {
      indicator.stopAnimation();
      entrance.stopAnimation();
      indicator.setValue(paneIndex(pane));
      entrance.setValue(1);
    };
    if (
      !changed ||
      reducedMotion ||
      !focused ||
      !active ||
      AppState.currentState !== "active"
    ) {
      settle();
      return;
    }
    indicator.stopAnimation();
    entrance.stopAnimation();
    entrance.setValue(0);
    const timing = {
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    };
    const animation = Animated.parallel([
      Animated.timing(indicator, { ...timing, toValue: paneIndex(pane), duration: 180 }),
      Animated.timing(entrance, { ...timing, toValue: 1, duration: 160 }),
    ]);
    animation.start();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") settle();
    });
    return () => {
      subscription.remove();
      animation.stop();
    };
  }, [pane, reducedMotion, focused, active, indicator, entrance]);

  const contentMotion = {
    opacity: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }),
    transform: [
      {
        translateX: entrance.interpolate({
          inputRange: [0, 1],
          outputRange: [pane === "reports" ? 6 : -6, 0],
        }),
      },
    ],
  };

  return (
    <View
      style={[styles.home, { backgroundColor: C.bg }, !active && styles.hidden]}
      pointerEvents={active ? "auto" : "none"}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
    >
      <View
        accessibilityRole="tablist"
        accessibilityLabel={analysisCoachText("Analysis views", locale)}
        style={styles.switchGutter}
      >
        <View
          onLayout={(event) => setRailWidth(event.nativeEvent.layout.width)}
          style={[styles.switch, { backgroundColor: C.soft }]}
        >
          <ConcentricSegmentBackground
            outerRadius={16}
            inset={4}
            selectedIndex={pane === "new" ? 0 : 1}
            interiorRadius={12}
            fill={isDark ? C.line : C.white}
            motionEnabled={!reducedMotion && focused && active}
          />
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.indicator,
              {
                backgroundColor: hasNativeConcentricCorners
                  ? "transparent"
                  : isDark
                    ? C.line
                    : C.white,
                width: Math.max(0, (railWidth - 8) / 2),
                opacity: railWidth > 0 ? 1 : 0,
                transform: [
                  {
                    translateX: indicator.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, Math.max(0, (railWidth - 8) / 2)],
                    }),
                  },
                ],
              },
            ]}
          />
          {(["new", "reports"] as const).map((name) => {
            const selected = pane === name;
            return (
              <Pressable
                key={name}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                aria-selected={selected}
                onPress={() => {
                  if (selectedPane.current !== name) {
                    selectedPane.current = name;
                    haptic("selection");
                    Keyboard.dismiss();
                    onChange(name);
                  }
                }}
                style={({ pressed }) => [styles.segment, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Text
                  style={[s.h3, styles.label, { color: selected ? C.green : C.muted }]}
                >
                  {analysisCoachText(name === "new" ? "New clip" : "My reports", locale)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {(["new", "reports"] as const).map((name) => (
        <Animated.View
          key={name}
          style={[styles.pane, contentMotion, pane !== name && styles.hidden]}
          pointerEvents={pane === name && active ? "auto" : "none"}
          accessibilityElementsHidden={pane !== name || !active}
          importantForAccessibility={
            pane === name && active ? "auto" : "no-hide-descendants"
          }
        >
          {name === "new" ? newClip : reports}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  home: { flex: 1 },
  switchGutter: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  switch: { flexDirection: "row", padding: 4, borderRadius: 16 },
  indicator: { position: "absolute", left: 4, top: 4, bottom: 4, borderRadius: 12 },
  segment: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { flexShrink: 1, textAlign: "center" },
  pane: { flex: 1 },
  hidden: { display: "none" },
});
