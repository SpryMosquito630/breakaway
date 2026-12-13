import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { Pressable, Text, View } from "react-native";
import type { ShotTechnique } from "../domain/shotTechnique";
import { techniqueMoments } from "../replays/evidence";
import { useTheme } from "./ui";
export function ShotEvidence({
  review,
  duration,
  onSeek,
}: {
  review: ShotTechnique | null;
  duration: number;
  onSeek: (time: number) => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const moments = techniqueMoments(review, duration);
  if (!moments.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={s.sectionLabel}>
        {copy("Review moments")}
      </Text>
      <Text style={s.small}>
        {copy("AI observations ·")} {statusCopy(review!.confidence)}{" "}
        {copy("confidence ·")} {review!.sampledFrames}{" "}
        {copy("sampled frames. Tap a moment to pause there.")}
      </Text>
      {moments.map((moment) => (
        <Pressable
          key={moment.id}
          accessibilityRole="button"
          accessibilityLabel={format(
            "{0} at {1} seconds. {2}",
            statusCopy(moment.title),
            moment.time.toFixed(2),
            moment.text,
          )}
          onPress={() => onSeek(moment.time)}
          style={({ pressed }) => ({
            borderBottomWidth: 1,
            borderBottomColor: C.line,
            paddingVertical: 12,
            minHeight: 48,
            gap: 6,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View style={[s.row, { gap: 12 }]}>
            <Text style={[s.h3, { flex: 1 }]}>{statusCopy(moment.title)}</Text>
            <Text style={[s.body, { color: C.green, fontVariant: ["tabular-nums"] }]}>
              {moment.time.toFixed(2)} s
            </Text>
          </View>
          <Text style={[s.body, { color: C.ink }]}>{moment.text}</Text>
        </Pressable>
      ))}
      <Text style={s.small}>{review!.limitations}</Text>
    </View>
  );
}
