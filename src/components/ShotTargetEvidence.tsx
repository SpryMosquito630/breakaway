import { useLocale } from "../i18n/LocaleProvider";
import { analysisCoachText, analysisCoachStatus } from "../i18n/analysisCoachCopy";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Disclosure, useTheme } from "./ui";
import { directCoachingText } from "../domain/coachingFeedback";
import type { ShotTargetAssociation, BodyRegionObservation } from "../domain/shotTarget";

const labels = { head: "Head", torso: "Torso", hips: "Hips", legs: "Legs", feet: "Feet" };
/** Show only useful observations; association metadata remains internal. */
export function ShotTargetEvidence({
  association,
  regions,
  onSeek,
}: {
  association?: ShotTargetAssociation;
  regions?: BodyRegionObservation[];
  time: number;
  onSeek: (time: number) => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  if (!association) return null;
  const observations =
    regions?.flatMap((row) => {
      const text = row.observation && directCoachingText(row.observation);
      return text && row.timestampSeconds !== null ? [{ ...row, text }] : [];
    }) ?? [];
  if (!observations.length) return null;
  return (
    <Disclosure label={analysisCoachText("Body position", locale)}>
      {observations.map((row) => (
        <View key={row.region} style={[styles.row, { borderBottomColor: C.line }]}>
          <Text style={s.h3}>{analysisCoachStatus(labels[row.region], locale)}</Text>
          <Text style={s.body}>{row.text}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={row.text}
            accessibilityHint={analysisCoachText(
              "Pause the clip at this observation.",
              locale,
            )}
            onPress={() => onSeek(row.timestampSeconds!)}
            style={styles.moment}
          >
            <Text style={[s.small, { color: C.green }]}>
              {analysisCoachText("View moment", locale)}
            </Text>
          </Pressable>
        </View>
      ))}
    </Disclosure>
  );
}
const styles = StyleSheet.create({
  row: { gap: 6, paddingVertical: 12, borderBottomWidth: 1 },
  moment: { minHeight: 48, justifyContent: "center" },
});
