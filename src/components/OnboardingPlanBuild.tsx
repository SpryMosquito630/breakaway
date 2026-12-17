import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AppState,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Check } from "lucide-react-native";
import {
  createPlanBuildSequence,
  planBuildFrame,
  type PlanBuildDetails,
} from "../domain/onboardingPlanBuild";
import { planBuildCopy } from "../i18n/onboardingPlanBuild";
import { formatNumber, type Locale } from "../i18n/catalog";

const colors = {
  lime: "#B6FF3B",
  white: "#F7FAF2",
  muted: "#ADB7A8",
  future: "#71816E",
  line: "#20301D",
};
/** One four-quarter clock drives both the straight progress line and its percentage. */
export function OnboardingPlanBuild({
  active,
  reducedMotion,
  locale,
  topInset = 0,
  details,
  onComplete,
}: {
  active: boolean;
  reducedMotion: boolean;
  locale: Locale;
  topInset?: number;
  name?: string;
  details: PlanBuildDetails;
  onComplete: () => void;
}) {
  const { width, height, fontScale } = useWindowDimensions();
  const compact = width < 360;
  const topSpacing = Math.max(
    24,
    Math.min(160, height * (compact || fontScale > 1.15 ? 0.13 : 0.2) - topInset - 12),
  );
  const [progress] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [trackWidth, setTrackWidth] = useState(0);
  const [frame, setFrame] = useState(() => planBuildFrame(0, reducedMotion));
  const complete = useRef(onComplete);
  complete.current = onComplete;
  const copy = planBuildCopy(details, locale);
  const translation = useMemo(
    () =>
      progress.interpolate({
        inputRange: [0, 1],
        outputRange: [-trackWidth, 0],
      }),
    [progress, trackWidth],
  );

  useEffect(() => {
    const sequence = createPlanBuildSequence({
      reducedMotion,
      onFrame: (next) => {
        // The fill and displayed number consume this exact same eased frame.
        progress.setValue(next.progress);
        setFrame((current) =>
          current.percent === next.percent &&
          current.stage === next.stage &&
          current.ready === next.ready
            ? current
            : next,
        );
      },
      onComplete: () => complete.current(),
    });
    const start = () => {
      if (active && AppState.currentState === "active") sequence.start();
    };
    start();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
      else sequence.pause();
    });
    return () => {
      sequence.dispose();
      subscription.remove();
    };
  }, [active, reducedMotion, progress]);

  return (
    <View style={[styles.root, { paddingTop: topSpacing }]}>
      <View
        style={styles.progressGroup}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={
          locale === "es" ? "Preparando tu plan" : "Preparing your plan"
        }
        accessibilityValue={{ min: 0, max: 100, now: frame.percent }}
      >
        <Text style={styles.percent}>{formatNumber(frame.percent, locale)}%</Text>
      </View>
      <Text
        accessibilityRole="header"
        style={[styles.heading, compact && styles.compactHeading]}
      >
        {copy.headline}
      </Text>
      <View
        style={styles.track}
        onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
        accessible={false}
      >
        <Animated.View
          style={[
            styles.fill,
            { opacity: trackWidth > 0 ? 1 : 0, transform: [{ translateX: translation }] },
          ]}
        />
      </View>
      <Text style={styles.status}>
        {frame.ready ? copy.readyStatus : copy.statuses[frame.stage]}
      </Text>
      <View style={styles.card}>
        <Text style={styles.cardHeading}>{copy.cardTitle}</Text>
        <View style={styles.rows}>
          {copy.rows.map((label, index) => (
            <View key={index} style={styles.row}>
              <View style={styles.bullet} />
              <Text style={styles.rowLabel}>{label}</Text>
              <View
                style={[
                  styles.checkCircle,
                  { opacity: index < frame.completedItems ? 1 : 0 },
                ]}
                accessible={false}
              >
                <Check size={16} color="#102006" strokeWidth={2.8} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", paddingBottom: 16 },
  progressGroup: { alignItems: "center", justifyContent: "center" },
  percent: {
    fontFamily: "Archivo_700Bold",
    fontSize: 64,
    lineHeight: 76,
    color: colors.white,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1.5,
  },
  heading: {
    color: colors.white,
    fontFamily: "Archivo_700Bold",
    fontSize: 25,
    lineHeight: 32,
    letterSpacing: -0.5,
    textAlign: "center",
    marginTop: 20,
  },
  compactHeading: { fontSize: 23, lineHeight: 30 },
  track: {
    width: "100%",
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.line,
    overflow: "hidden",
    marginTop: 28,
  },
  fill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 4,
    backgroundColor: colors.lime,
  },
  status: {
    fontFamily: "Archivo_400Regular",
    fontSize: 15,
    lineHeight: 23,
    color: colors.muted,
    textAlign: "center",
    marginTop: 16,
    minHeight: 23,
  },
  card: {
    width: "100%",
    marginTop: 36,
    padding: 20,
    borderRadius: 24,
    backgroundColor: "#131714",
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  cardHeading: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 20,
    lineHeight: 27,
    color: colors.white,
  },
  rows: { gap: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    paddingVertical: 8,
  },
  bullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.white,
    flexShrink: 0,
  },
  rowLabel: {
    flex: 1,
    fontFamily: "Archivo_400Regular",
    fontSize: 16,
    lineHeight: 23,
    color: colors.white,
  },
  checkCircle: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: colors.lime,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
