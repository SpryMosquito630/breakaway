import { Pressable, StyleSheet, Text, View } from "react-native";
import { Flame, ChevronRight } from "lucide-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useTrainingStreak } from "../social/useTrainingStreak";
export { TrainingStreakScreen as TrainingStreakDetail } from "../screens/TrainingStreakScreen";
export function TrainingStreakSummary({
  navigation,
  compact = false,
}: {
  navigation: any;
  compact?: boolean;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const streak = useTrainingStreak();
  const streakColor = streak.current > 0 ? C.flare : C.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${socialCopy("trainingStreak", locale)}, ${streak.current}`}
      onPress={() => navigation.navigate("TrainingStreak")}
      style={({ pressed }) => [
        compact ? styles.header : s.row,
        { minHeight: 48, opacity: pressed ? 0.65 : 1 },
      ]}
    >
      {compact ? (
        <Flame size={22} color={streakColor} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
          <Flame size={22} color={streakColor} />
          <Text style={s.h3}>{socialCopy("trainingStreak", locale)}</Text>
        </View>
      )}
      <Text style={[s.h3, { color: streakColor }, compact && styles.count]}>
        {streak.current}
      </Text>
      {!compact ? <ChevronRight size={18} color={C.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minWidth: 48,
    paddingHorizontal: 8,
    marginRight: 12,
  },
  count: { fontVariant: ["tabular-nums"] },
});
