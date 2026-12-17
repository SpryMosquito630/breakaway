import { StyleSheet, Text, View } from "react-native";
import { validShotTechnique, type ShotTechnique } from "../domain/shotTechnique";
import { directCoachingText } from "../domain/coachingFeedback";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisCoachText } from "../i18n/analysisCoachCopy";
import { useTheme } from "./ui";

/** The completed review's existing cue; personal saved takeaways remain separate. */
export function ShotReviewCue({
  review,
  duration,
  busy,
  unavailable,
}: {
  review: ShotTechnique | null;
  duration: number;
  busy: boolean;
  unavailable: boolean;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  if (busy || unavailable || !validShotTechnique(review, duration) || !review.improvement)
    return null;
  const improvement = directCoachingText(review.improvement.text);
  if (!improvement) return null;
  return (
    <View style={styles.cue}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[s.sectionLabel, { color: C.green }]}>
          {analysisCoachText("How to improve", locale)}
        </Text>
        <Text style={s.small}>{analysisCoachText("AI estimate", locale)}</Text>
      </View>
      <Text style={[s.body, { color: C.ink }]}>{improvement}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cue: { gap: 8 },
  heading: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 8 },
});
