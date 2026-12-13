import { Pressable, StyleSheet, Text, View } from "react-native";
import { Flame, ChevronRight, Check } from "lucide-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useTrainingStreak } from "../social/useTrainingStreak";
import { Page, Button } from "./ui";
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
export function TrainingStreakDetail() {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const streak = useTrainingStreak();
  return (
    <Page>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {[
          { label: "currentStreak" as const, value: streak.current },
          { label: "longestStreak" as const, value: streak.longest },
        ].map((item) => (
          <View key={item.label} style={[s.note, { flex: 1, gap: 8 }]}>
            <Text style={[s.h1, { color: item.value > 0 ? C.flare : C.muted }]}>
              {item.value}
            </Text>
            <Text style={s.body}>{socialCopy(item.label, locale)}</Text>
          </View>
        ))}
      </View>
      <Text style={s.body}>{socialCopy("streakExplanation", locale)}</Text>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={s.h2}>
          {socialCopy("thisWeek", locale)}
        </Text>
        <View style={{ flexDirection: "row", gap: 4 }}>
          {streak.week.map((day) => (
            <View
              key={day.day}
              accessible
              accessibilityLabel={`${day.date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}, ${socialCopy(day.active ? "practiceRecorded" : "noPracticeRecorded", locale)}`}
              style={{
                flex: 1,
                alignItems: "center",
                gap: 8,
                paddingVertical: 12,
                borderRadius: 12,
                backgroundColor: day.active ? `${C.flare}16` : C.soft,
                borderWidth: day.today ? 1 : 0,
                borderColor: C.flare,
              }}
            >
              <Text style={s.small}>
                {day.date.toLocaleDateString(locale, { weekday: "short" }).slice(0, 2)}
              </Text>
              {day.active ? (
                <Check size={20} color={C.flare} />
              ) : (
                <Text style={s.small}>{day.date.getDate()}</Text>
              )}
            </View>
          ))}
        </View>
      </View>
      <Text style={s.small}>{socialCopy("streakSource", locale)}</Text>
      {streak.error ? (
        <>
          <Text accessibilityLiveRegion="polite" style={s.body}>
            {socialCopy("streakError", locale)}
          </Text>
          <Button
            label={socialCopy("retry", locale)}
            onPress={() => {
              void streak.retry();
            }}
          />
        </>
      ) : null}
    </Page>
  );
}
