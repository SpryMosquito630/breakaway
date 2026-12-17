import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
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
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const moments = techniqueMoments(review, duration);
  if (!moments.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={s.sectionLabel}>
        {copy("Review moments")}
      </Text>
      {moments.map((moment) => (
        <Pressable
          key={moment.id}
          accessibilityRole="button"
          accessibilityLabel={`${statusCopy(moment.title)}. ${moment.text}`}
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
          </View>
          <Text style={[s.body, { color: C.ink }]}>{moment.text}</Text>
        </Pressable>
      ))}
    </View>
  );
}
