import { ArrowUpRight } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { validShotTechnique, type ShotTechnique } from "../domain/shotTechnique";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisCoachFormat, analysisCoachText } from "../i18n/analysisCoachCopy";
import { techniqueLabels } from "../replays/evidence";
import { useTheme } from "./ui";

/** Only this clip's validated provider response supplies coaching observations. */
export function ShotFeedback({
  review,
  duration,
  busy,
  unavailable,
  onSeek,
}: {
  review: ShotTechnique | null;
  duration: number;
  busy: boolean;
  unavailable: boolean;
  onSeek: (time: number) => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  if (busy || unavailable || !validShotTechnique(review, duration)) return null;
  // The service may be unable to link every category to visible evidence.
  // Never fill an absent observation with sample feedback.
  const observations = review.categories.filter(
    (category) => category.timestampSeconds !== null,
  );
  return (
    <View style={styles.feedback}>
      <View style={styles.intro}>
        <Text accessibilityRole="header" style={s.h2}>
          {analysisCoachText("Your feedback", locale)}
        </Text>
        <Text style={[s.body, { color: C.ink }]}>{review.summary}</Text>
      </View>
      {observations.map((observation, index) => (
        <Pressable
          key={observation.id}
          accessibilityRole="button"
          accessibilityLabel={analysisCoachFormat(
            "{0} at {1} seconds. {2}",
            locale,
            analysisCoachText(
              techniqueLabels[observation.id] as
                "Body control" | "Striking action" | "Follow-through",
              locale,
            ),
            observation.timestampSeconds!,
            observation.reason,
          )}
          accessibilityHint={analysisCoachText(
            "Pause the clip at this observation.",
            locale,
          )}
          onPress={() => onSeek(observation.timestampSeconds!)}
          style={({ pressed }) => [
            styles.observation,
            index > 0 && {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: C.line,
            },
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <ArrowUpRight size={22} color={C.green} strokeWidth={1.8} aria-hidden />
          <View style={styles.observationText}>
            <Text style={s.h3}>
              {analysisCoachText(
                techniqueLabels[observation.id] as
                  "Body control" | "Striking action" | "Follow-through",
                locale,
              )}
            </Text>
            <Text style={[s.body, { color: C.ink }]}>{observation.reason}</Text>
          </View>
        </Pressable>
      ))}
      {!observations.length ? <Text style={s.small}>{review.limitations}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  feedback: { gap: 8, paddingTop: 8 },
  intro: { gap: 8, paddingBottom: 8 },
  observation: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 16,
    minHeight: 48,
  },
  observationText: { flex: 1, minWidth: 0, gap: 4 },
});
