import { systemFontFamily } from "../theme/typography";
import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react-native";
import {
  Animated,
  AppState,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { ShotTechnique as Review } from "../domain/shotTechnique";
import { createSheetPresence } from "../domain/sheetPresence";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { Button, useTheme } from "./ui";
import { haptic } from "../utils/haptics";
import { ShotFeedback } from "./ShotFeedback";

const labels = {
  body_control: "Body control",
  striking_action: "Striking action",
  follow_through: "Follow-through",
};
export function ShotTechnique({
  review,
  busy,
  error,
  connectionRequired,
  retryDisabled,
  onRetry,
  onSeek,
  onRefreshFeedback,
  refreshFeedbackDisabled,
}: {
  review: Review | null;
  busy: boolean;
  error: string;
  connectionRequired: boolean;
  retryDisabled: boolean;
  onRetry: () => void;
  onSeek: (time: number) => void;
  onRefreshFeedback?: () => void;
  refreshFeedbackDisabled?: boolean;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  // A distinct request survives close/reopen/close batched into one React commit.
  const [request, setRequest] = useState({ open: false });
  const { open } = request;
  const [present, setPresent] = useState(false);
  const reducedMotion = useReducedMotion();
  const visibility = useRef(new Animated.Value(0)).current;
  const presence = useRef(createSheetPresence()).current;
  const requestedOpen = useRef(false);
  const active = useRef(
    AppState.currentState !== "background" && AppState.currentState !== "inactive",
  );
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  const show = () => {
    if (requestedOpen.current) return;
    presence.cancel();
    requestedOpen.current = true;
    setPresent(true);
    setRequest({ open: true });
  };
  const close = (immediate = false) => {
    if (!requestedOpen.current && !immediate) return;
    presence.cancel();
    requestedOpen.current = false;
    setRequest({ open: false });
    if (immediate) {
      animation.current?.stop();
      visibility.setValue(0);
      setPresent(false);
    }
  };
  useLayoutEffect(() => {
    if (!present) return;
    const finish = presence.begin(open);
    const toValue = open ? 1 : 0;
    if (!active.current) {
      visibility.setValue(toValue);
      if (finish(true)) setPresent(false);
      return () => presence.cancel();
    }
    const transition = Animated.timing(visibility, {
      toValue,
      duration: reducedMotion ? 160 : open ? 220 : 160,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.current = transition;
    transition.start(({ finished }) => {
      if (finish(finished)) setPresent(false);
    });
    return () => {
      presence.cancel();
      transition.stop();
      if (animation.current === transition) animation.current = null;
    };
  }, [request, open, present, reducedMotion, presence, visibility]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      active.current = state === "active";
      if (active.current) return;
      presence.cancel();
      animation.current?.stop();
      visibility.setValue(requestedOpen.current ? 1 : 0);
      if (!requestedOpen.current) setPresent(false);
    });
    return () => {
      subscription.remove();
      presence.cancel();
      animation.current?.stop();
    };
  }, [presence, visibility]);
  const score = review?.score ?? null;
  const status = busy
    ? "Reviewing…"
    : score !== null
      ? "AI estimate"
      : connectionRequired
        ? "Not connected"
        : error
          ? "Unavailable"
          : review
            ? "Not scored"
            : "Not reviewed";
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={format(
          "Technique score, {0}. {1}. View details.",
          score ?? (review ? copy("not scored") : copy("not reviewed")),
          statusCopy(status),
        )}
        accessibilityState={{ expanded: open, busy }}
        onPress={() => {
          haptic("selection");
          show();
        }}
        style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.78 : 1 }]}
      >
        <View style={styles.scoreLabel}>
          <Text style={s.h3}>{copy("Technique score")}</Text>
          {score === null || busy ? (
            <Text style={[styles.caption, { color: C.muted }]}>{statusCopy(status)}</Text>
          ) : null}
        </View>
        <View style={styles.reading}>
          <Text
            accessibilityLiveRegion="polite"
            style={[score === null ? styles.empty : styles.value, { color: C.ink }]}
          >
            {score ?? statusCopy(status)}
          </Text>
          {score !== null ? (
            <Text style={[styles.unit, { color: C.muted }]}>/100</Text>
          ) : null}
        </View>
        <ChevronRight size={16} color={C.muted} aria-hidden={true} />
      </Pressable>
      <Modal
        visible={present}
        transparent
        animationType="none"
        onRequestClose={() => close()}
      >
        <View
          style={styles.shade}
          pointerEvents={open ? "auto" : "none"}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? "auto" : "no-hide-descendants"}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "rgba(0,0,0,0.5)", opacity: visibility },
            ]}
          />
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={() => close()}
          />
          <Animated.View
            accessibilityViewIsModal
            onAccessibilityEscape={() => close()}
            style={[
              styles.sheet,
              {
                backgroundColor: C.bg,
                opacity: visibility,
                transform: [
                  {
                    scale: reducedMotion
                      ? 1
                      : visibility.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.97, 1],
                        }),
                  },
                ],
              },
            ]}
          >
            <View style={[s.row, { paddingHorizontal: 20, paddingTop: 8 }]}>
              <Text accessibilityRole="header" style={s.h2}>
                {copy("Technique")}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy("Close technique details")}
                onPress={() => close()}
                style={styles.close}
              >
                <Text style={[s.h3, { color: C.green }]}>{copy("Done")}</Text>
              </Pressable>
            </View>
            <ScrollView
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16 }}
            >
              <Text style={s.small}>
                {copy(
                  "AI coaching estimate · Subjective, not a validated technique test.",
                )}
              </Text>
              {review ? (
                <>
                  {review.categories
                    .filter((category) => category.score !== null)
                    .map((category) => (
                      <View key={category.id} style={s.row}>
                        <Text style={s.h3}>{statusCopy(labels[category.id])}</Text>
                        <Text style={s.h3}>{category.score}/100</Text>
                      </View>
                    ))}
                  <ShotFeedback
                    review={review}
                    duration={review.durationSeconds}
                    busy={busy}
                    unavailable={Boolean(error)}
                    refreshFeedbackDisabled={refreshFeedbackDisabled}
                    onRefreshFeedback={
                      onRefreshFeedback
                        ? () => {
                            close(true);
                            onRefreshFeedback();
                          }
                        : undefined
                    }
                    onSeek={(time) => {
                      close(true);
                      onSeek(time);
                    }}
                  />
                </>
              ) : (
                <Text accessibilityRole={error ? "alert" : undefined} style={s.body}>
                  {busy
                    ? copy("Reviewing the visible shot sequence…")
                    : statusCopy(error) ||
                      copy("Analyze movement to review this video’s technique.")}
                </Text>
              )}
              <Text style={s.small}>
                {copy(
                  "Review checks the current connection and asks before sending video frames.",
                )}
              </Text>
              {!busy ? (
                <Button
                  label={review ? copy("Review again") : copy("Retry technique review")}
                  kind="secondary"
                  disabled={retryDisabled}
                  onPress={() => {
                    close(true);
                    onRetry();
                  }}
                />
              ) : null}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  tile: {
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
    minHeight: 72,
    gap: 12,
    paddingVertical: 12,
  },
  scoreLabel: { flex: 1, minWidth: 0, gap: 4 },
  reading: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
    flexWrap: "wrap",
    minHeight: 34,
  },
  value: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    fontSize: 28,
    lineHeight: 34,
  },
  empty: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 18,
    lineHeight: 26,
  },
  unit: {
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontSize: 13,
    lineHeight: 20,
  },
  action: { flexDirection: "row", alignItems: "center", gap: 2, flexWrap: "wrap" },
  caption: {
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontSize: 12,
    lineHeight: 18,
    flexShrink: 1,
  },
  shade: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  sheet: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "85%",
    borderRadius: 16,
    overflow: "hidden",
  },
  close: { minHeight: 48, paddingHorizontal: 12, justifyContent: "center" },
});
