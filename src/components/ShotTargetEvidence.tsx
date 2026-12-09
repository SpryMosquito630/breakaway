import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Disclosure, useTheme } from "./ui";
import {
  targetAssociationAt,
  type ShotTargetAssociation,
  type BodyRegionObservation,
} from "../domain/shotTarget";

const labels = { head: "Head", torso: "Torso", hips: "Hips", legs: "Legs", feet: "Feet" };
/** Evidence remains readable offline when it was saved with a validated report. */
export function ShotTargetEvidence({
  association,
  regions,
  time,
  onSeek,
}: {
  association?: ShotTargetAssociation;
  regions?: BodyRegionObservation[];
  time: number;
  onSeek: (time: number) => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  if (!association) return null;
  const frame = targetAssociationAt(association, time);
  const status =
    frame?.status === "tracked"
      ? "Selected body visible"
      : frame?.status === "ambiguous"
        ? "Player unclear"
        : frame?.status === "lost"
          ? "Selected body lost"
          : "No associated body at this moment";
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityLiveRegion="polite" style={s.small}>
        {statusCopy(status)}
      </Text>
      <Disclosure label={copy("Selected-player evidence")}>
        <Text style={s.small}>
          {copy(
            "Association follows visible body position. It cannot verify identity through crossings or hidden frames.",
          )}
        </Text>
        {regions?.map((row) => (
          <View key={row.region} style={[styles.row, { borderBottomColor: C.line }]}>
            <Text style={s.h3}>{statusCopy(labels[row.region])}</Text>
            <Text style={s.body}>
              {row.observation ?? copy("Not visible clearly enough to comment.")}
            </Text>
            {row.timestampSeconds !== null && row.observation !== null ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={format(
                  "View {0} observation at {1} seconds",
                  statusCopy(labels[row.region]).toLowerCase(),
                  row.timestampSeconds.toFixed(2),
                )}
                onPress={() => onSeek(row.timestampSeconds!)}
                style={styles.moment}
              >
                <Text style={[s.small, { color: C.green }]}>
                  {row.timestampSeconds.toFixed(2)}
                  {copy("s · View moment")}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ))}
        {association.frames
          .filter((f) => f.status === "lost" || f.status === "ambiguous")
          .map((frame) => (
            <Pressable
              key={frame.timestampSeconds}
              accessibilityRole="button"
              accessibilityLabel={format(
                "View {0} at {1} seconds",
                frame.status === "lost" ? copy("body loss") : copy("unclear player"),
                frame.timestampSeconds.toFixed(2),
              )}
              onPress={() => onSeek(frame.timestampSeconds)}
              style={styles.moment}
            >
              <Text style={[s.small, { color: C.green }]}>
                {frame.timestampSeconds.toFixed(2)}
                {copy("s ·")}{" "}
                {frame.status === "lost" ? copy("Body lost") : copy("Player unclear")}
              </Text>
            </Pressable>
          ))}
      </Disclosure>
    </View>
  );
}
const styles = StyleSheet.create({
  row: { gap: 6, paddingVertical: 12, borderBottomWidth: 1 },
  moment: { minHeight: 48, justifyContent: "center" },
});
