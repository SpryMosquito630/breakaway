import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  AppState,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import type { AnalysisProgressState } from "../domain/analysisProgress";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisProgressCopy } from "../i18n/analysisProgress";
import { AnalysisScanner } from "./AnalysisScanner";
import { TechniqueScoreReveal } from "./TechniqueScoreReveal";
import { getPalette } from "../theme/palette";

const FOREST = "#07110B";
const C = getPalette("dark");
const LIME = C.lime;
const INK = C.ink;
const MUTED = C.muted;

type Props = {
  state: AnalysisProgressState | null;
  reducedMotion: boolean;
  onCancel: () => void;
  onPresented: (ticket: number) => void;
  onRevealComplete: (ticket: number) => void;
};

/** Retain the native host while visible=false completes its dismissal. */
export function AnalysisProcessing(props: Props) {
  const [shown, setShown] = useState(false);
  const retainedState = useRef(props.state);
  if (props.state) retainedState.current = props.state;
  const state = props.state ?? retainedState.current;
  const visible = props.state !== null;
  useEffect(() => {
    if (!visible) setShown(false);
  }, [visible]);
  if (!state) return null;
  const reveal = state.phase === "reveal";
  const close = () => (reveal ? props.onRevealComplete(state.ticket) : props.onCancel());
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onShow={() => setShown(true)}
      onRequestClose={close}
    >
      <SafeAreaProvider style={styles.screen}>
        {reveal && state.score !== null ? (
          <TechniqueScoreReveal
            score={state.score}
            reducedMotion={props.reducedMotion}
            embedded
            onComplete={() => props.onRevealComplete(state.ticket)}
          />
        ) : (
          <ProcessingContent {...props} state={state} shown={shown} />
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

function ProcessingContent({
  state,
  reducedMotion,
  onCancel,
  onPresented,
  shown,
}: Props & { state: AnalysisProgressState; shown: boolean }) {
  const { locale } = useLocale();
  const copy = analysisProgressCopy(locale);
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const compact = height < 700 || fontScale > 1.25;
  const scannerWidth = Math.min(192, Math.max(148, width * 0.48));
  const scannerHeight = scannerWidth * 0.9;
  const [active, setActive] = useState(
    AppState.currentState !== "background" && AppState.currentState !== "inactive",
  );
  const [completedLayout, setCompletedLayout] = useState<number | null>(null);
  const complete = state.phase === "complete";
  const presented = useRef(onPresented);
  presented.current = onPresented;
  useEffect(() => {
    const listener = AppState.addEventListener("change", (next) =>
      setActive(next === "active"),
    );
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!complete || !active || !shown || completedLayout !== state.ticket) return;
    let second: number | null = null;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => presented.current(state.ticket));
    });
    return () => {
      cancelAnimationFrame(first);
      if (second !== null) cancelAnimationFrame(second);
    };
  }, [complete, active, shown, completedLayout, state.ticket]);
  useEffect(() => {
    if (complete && active && shown)
      AccessibilityInfo.announceForAccessibility(copy.complete);
  }, [complete, active, shown, locale]);
  const stageLabel = complete
    ? copy.complete
    : state.stage === "feedback"
      ? copy.feedback
      : state.stage === "checking"
        ? copy.checking
        : copy.preparing;
  return (
    <View
      accessibilityViewIsModal
      onAccessibilityEscape={onCancel}
      style={[
        styles.screen,
        {
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 12),
          paddingLeft: Math.max(insets.left, 20),
          paddingRight: Math.max(insets.right, 20),
        },
      ]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, compact && styles.contentCompact]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scannerWrap}>
          <AnalysisScanner
            width={scannerWidth}
            height={scannerHeight}
            active={active && !complete}
            reducedMotion={reducedMotion}
          />
        </View>
        <View style={styles.heading}>
          <Text
            accessibilityRole="header"
            style={[styles.title, width < 360 && styles.titleNarrow]}
          >
            {complete ? copy.readyTitle : copy.title}
          </Text>
          <Text accessibilityLiveRegion="polite" style={styles.subtitle}>
            {stageLabel}
          </Text>
        </View>
        <View
          key={complete ? "complete" : "pending"}
          testID="analysis-progress"
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={complete ? copy.complete : copy.estimate}
          accessibilityValue={{
            min: 0,
            max: 100,
            now: state.percent,
            text: copy.progress(state.percent, complete),
          }}
          onLayout={() => {
            if (complete) setCompletedLayout(state.ticket);
          }}
          style={styles.progress}
        >
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${state.percent}%` }]} />
          </View>
          <View style={styles.progressReading}>
            <Text style={styles.estimate}>
              {complete ? copy.complete : copy.estimate}
            </Text>
            <Text style={styles.percent}>{state.percent}%</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: FOREST },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingTop: 24,
    paddingBottom: 44,
    gap: 26,
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  contentCompact: { paddingTop: 16, paddingBottom: 24, gap: 22 },
  scannerWrap: { alignItems: "center", marginBottom: 2 },
  heading: { gap: 10, alignItems: "center" },
  title: {
    fontFamily: "Archivo_700Bold",
    fontSize: 28,
    lineHeight: 35,
    letterSpacing: -0.65,
    textAlign: "center",
    color: INK,
  },
  titleNarrow: { fontSize: 26, lineHeight: 33 },
  subtitle: {
    fontFamily: "Archivo_400Regular",
    fontSize: 16,
    lineHeight: 24,
    color: MUTED,
    textAlign: "center",
  },
  progress: { gap: 12, width: "100%", maxWidth: 360, alignSelf: "center", marginTop: 4 },
  progressReading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 14,
  },
  percent: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 15,
    lineHeight: 22,
    color: INK,
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "#3C4636",
    width: "100%",
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 3, backgroundColor: LIME },
  estimate: {
    fontFamily: "Archivo_400Regular",
    fontSize: 12,
    lineHeight: 20,
    color: MUTED,
    flex: 1,
    minWidth: 0,
  },
});
