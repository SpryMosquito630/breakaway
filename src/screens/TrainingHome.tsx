import { useApp } from "../state/AppState";
import { useLocalDay } from "../hooks/useLocalDay";
import { trainingHeaderDate } from "../i18n/trainingWeekPlan";
import {
  adoptLegacyPositionProgram,
  canAdoptLegacyPositionProgram,
} from "../domain/trainingWeekPlan";
import { useLocale } from "../i18n/LocaleProvider";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { Today } from "./Home";
import { Library } from "./Library";
import { useTheme } from "../theme/ThemeProvider";
import { haptic } from "../utils/haptics";
import { requestedTrainingPane, type TrainingPane } from "../navigation/training";
import {
  ConcentricSegmentBackground,
  hasNativeConcentricCorners,
} from "../components/ConcentricBackground";

const paneIndex = (pane: TrainingPane) => (pane === "Plan" ? 0 : 1);

export function TrainingHome({ navigation, route }: { navigation: any; route: any }) {
  const { C, isDark } = useTheme();
  const { text, locale } = useLocale();
  const now = useLocalDay();
  const { data, update, loading, recovery, error } = useApp();
  const mayAdopt = canAdoptLegacyPositionProgram(data);
  const focused = useIsFocused();
  useEffect(() => {
    if (focused && !loading && !recovery && !error && mayAdopt)
      update((current) => adoptLegacyPositionProgram(current, new Date()));
  }, [focused, loading, recovery, error, mayAdopt, update]);
  const requested = requestedTrainingPane(route.params?.pane);
  const [pane, setPane] = useState<TrainingPane>(requested ?? "Plan");
  const selectedPane = useRef(pane);
  const previousPane = useRef(pane);
  const [railWidth, setRailWidth] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [indicator] = useState(() => new Animated.Value(paneIndex(pane)));
  const [entrance] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (requested) {
      selectedPane.current = requested;
      setPane(requested);
      // Consume explicit destinations so the same action can select it again later.
      navigation.setParams({ pane: undefined });
    }
  }, [navigation, requested]);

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
    // Focus gates motion only. The child screens keep their existing navigation context.
    if (!changed || reducedMotion || !focused || AppState.currentState !== "active") {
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
  }, [pane, reducedMotion, focused, indicator, entrance]);

  const contentMotion = {
    opacity: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }),
    transform: [
      {
        translateX: entrance.interpolate({
          inputRange: [0, 1],
          outputRange: [pane === "Drills" ? 6 : -6, 0],
        }),
      },
    ],
  };

  return (
    <View style={[styles.home, { backgroundColor: C.bg }]}>
      <Text style={[styles.currentDate, { color: C.muted }]}>
        {trainingHeaderDate(now, locale)}
      </Text>
      <View
        accessibilityRole="tablist"
        accessibilityLabel={text("Training")}
        style={styles.switchGutter}
      >
        <View
          onLayout={(event) => setRailWidth(event.nativeEvent.layout.width)}
          style={[styles.switch, { backgroundColor: C.soft }]}
        >
          <ConcentricSegmentBackground
            outerRadius={16}
            inset={4}
            selectedIndex={paneIndex(pane)}
            interiorRadius={12}
            fill={isDark ? C.line : C.white}
            motionEnabled={!reducedMotion && focused}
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
          {(["Plan", "Drills"] as const).map((name) => {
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
                    setPane(name);
                  }
                }}
                style={({ pressed }) => [styles.segment, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.label, { color: selected ? C.green : C.muted }]}>
                  {text(name)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {/* Switch visibility immediately; retain each screen's filters and scroll view. */}
      <Animated.View
        style={[styles.pane, contentMotion, pane !== "Plan" && styles.hidden]}
        pointerEvents={pane === "Plan" ? "auto" : "none"}
        accessibilityElementsHidden={pane !== "Plan"}
        importantForAccessibility={pane === "Plan" ? "auto" : "no-hide-descendants"}
      >
        <Today navigation={navigation} />
      </Animated.View>
      <Animated.View
        style={[styles.pane, contentMotion, pane !== "Drills" && styles.hidden]}
        pointerEvents={pane === "Drills" ? "auto" : "none"}
        accessibilityElementsHidden={pane !== "Drills"}
        importantForAccessibility={pane === "Drills" ? "auto" : "no-hide-descendants"}
      >
        <Library navigation={navigation} />
      </Animated.View>
    </View>
  );
}

const trainFontFamily =
  Platform.OS === "ios"
    ? "System"
    : Platform.OS === "android"
      ? "sans-serif"
      : "system-ui";

const styles = StyleSheet.create({
  home: { flex: 1 },
  currentDate: {
    fontFamily: trainFontFamily,
    fontWeight: "400",
    fontSize: 15,
    lineHeight: 21,
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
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
  label: {
    fontFamily: trainFontFamily,
    fontWeight: "600",
    fontSize: 16,
    lineHeight: 22,
    flexShrink: 1,
    textAlign: "center",
  },
  pane: { flex: 1 },
  hidden: { display: "none" },
});
