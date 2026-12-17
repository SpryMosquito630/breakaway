import { ArrowDownRight, ArrowUpRight } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { gradedShotTechnique, type ShotTechnique } from "../domain/shotTechnique";
import { directCoachingText } from "../domain/coachingFeedback";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisCoachText } from "../i18n/analysisCoachCopy";
import { techniqueLabels } from "../replays/evidence";
import { Button, useTheme } from "./ui";

/** Only this clip's validated provider response supplies coaching observations. */
export function ShotFeedback({
  review,
  duration,
  busy,
  unavailable,
  onSeek,
  onRefreshFeedback,
  refreshFeedbackDisabled = false,
}: {
  review: ShotTechnique | null;
  duration: number;
  busy: boolean;
  unavailable: boolean;
  onSeek: (time: number) => void;
  onRefreshFeedback?: () => void;
  refreshFeedbackDisabled?: boolean;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  if (busy || unavailable || !gradedShotTechnique(review, duration)) return null;
  const strengths =
    review.strengths
      ?.flatMap((strength) => {
        const text = directCoachingText(strength.text);
        return text ? [{ ...strength, text }] : [];
      })
      .slice(0, 2) ?? [];
  // Historical reasons mix positives and corrections. Keep their category labels
  // rather than misrepresenting them as explicit provider-identified strengths.
  const observations =
    review.strengths === undefined
      ? review.categories.flatMap((category) => {
          const text = directCoachingText(category.reason);
          return category.score !== null && category.timestampSeconds !== null && text
            ? [{ ...category, text }]
            : [];
        })
      : [];
  const improvement = review.improvement && directCoachingText(review.improvement.text);
  const rows = strengths.length
    ? strengths.map((strength, index) => ({
        id: `strength-${index}`,
        text: strength.text,
        time: strength.timestampSeconds,
        title: null,
      }))
    : observations.map((observation) => ({
        id: observation.id,
        text: observation.text,
        time: observation.timestampSeconds!,
        title: techniqueLabels[observation.id],
      }));
  return (
    <View style={styles.feedback}>
      {rows.map((row) => (
        <Pressable
          key={row.id}
          accessibilityRole="button"
          accessibilityLabel={row.text}
          accessibilityHint={analysisCoachText(
            "Pause the clip at this observation.",
            locale,
          )}
          onPress={() => onSeek(row.time)}
          style={({ pressed }) => [styles.observation, { opacity: pressed ? 0.7 : 1 }]}
        >
          <ArrowUpRight size={22} color={C.green} strokeWidth={1.8} aria-hidden />
          <View style={styles.observationText}>
            {row.title ? (
              <Text style={s.h3}>
                {analysisCoachText(
                  row.title as "Body control" | "Striking action" | "Follow-through",
                  locale,
                )}
              </Text>
            ) : null}
            <Text style={[s.body, { color: C.ink }]}>{row.text}</Text>
          </View>
        </Pressable>
      ))}
      <View style={styles.improvement}>
        {improvement ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={improvement}
            accessibilityHint={analysisCoachText(
              "Pause the clip at this observation.",
              locale,
            )}
            onPress={() => onSeek(review.improvement!.timestampSeconds)}
            style={({ pressed }) => [styles.observation, { opacity: pressed ? 0.7 : 1 }]}
          >
            <ArrowDownRight size={22} color={C.danger} strokeWidth={1.8} aria-hidden />
            <View style={styles.observationText}>
              <Text style={[s.body, { color: C.ink }]}>{improvement}</Text>
            </View>
          </Pressable>
        ) : (
          <>
            <Text style={s.body}>
              {analysisCoachText("Analyze again for a specific improvement.", locale)}
            </Text>
            {onRefreshFeedback ? (
              <Button
                label={analysisCoachText("Try analysis again", locale)}
                kind="secondary"
                disabled={refreshFeedbackDisabled}
                onPress={onRefreshFeedback}
              />
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  feedback: { gap: 8, paddingTop: 8 },
  improvement: { gap: 8 },
  observation: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 16,
    minHeight: 48,
  },
  observationText: { flex: 1, minWidth: 0, gap: 4 },
});
