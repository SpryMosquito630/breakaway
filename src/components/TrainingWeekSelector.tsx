import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Check } from "lucide-react-native";
import type { AppData } from "../domain/model";
import { localDateKey } from "../domain/planning";
import { currentTrainingWeek } from "../domain/trainingWeekPlan";
import { scheduleForDate } from "../domain/trainingSchedule";
import { useLocale } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { haptic } from "../utils/haptics";

export function TrainingWeekSelector({
  data,
  now,
  selected,
  onSelect,
}: {
  data: AppData;
  now: Date;
  selected: string;
  onSelect: (date: Date) => void;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const { width } = useWindowDimensions();
  const todayWidth = 56;
  const dayWidth = Math.max(44, (width - 40 - 24 - todayWidth) / 6);
  const realToday = localDateKey(now);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.week}
      accessibilityRole="tablist"
      accessibilityLabel={locale === "es" ? "Días de esta semana" : "Days this week"}
    >
      {currentTrainingWeek(now).map((date) => {
        const key = localDateKey(date);
        const today = key === realToday;
        const chosen = key === selected;
        const schedule = scheduleForDate(data, date, now);
        const status = schedule.completed
          ? locale === "es"
            ? "Completado"
            : "Completed"
          : schedule.match
            ? locale === "es"
              ? "Partido"
              : "Match"
            : schedule.planned
              ? locale === "es"
                ? "Entrenamiento"
                : "Training"
              : locale === "es"
                ? "Descanso"
                : "Rest";
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: chosen }}
            accessibilityLabel={`${date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${today ? (locale === "es" ? ", Hoy" : ", Today") : ""} · ${status}`}
            onPress={() => {
              haptic("selection");
              onSelect(date);
            }}
            style={({ pressed }) => [
              styles.dayTouch,
              { width: today ? todayWidth : dayWidth, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View
              accessible={false}
              pointerEvents="none"
              style={[
                styles.day,
                today && styles.currentDay,
                {
                  backgroundColor: today ? C.lime : chosen ? C.pitchSoft : "transparent",
                  borderColor: today || chosen ? C.green : C.line,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.weekday,
                  { color: today ? C.onLime : chosen ? C.ink : C.muted },
                  chosen && styles.selectedText,
                ]}
              >
                {date.toLocaleDateString(locale, { weekday: "short" }).replace(/\.$/, "")}
              </Text>
              <Text
                style={[
                  styles.date,
                  { color: today ? C.onLime : C.ink },
                  chosen && styles.selectedText,
                ]}
              >
                {date.getDate()}
              </Text>
              {today ? (
                <View style={styles.status}>
                  <Text style={[styles.today, { color: C.onLime }]}>
                    {schedule.planned || schedule.match
                      ? locale === "es"
                        ? "Entrenar"
                        : "Train"
                      : locale === "es"
                        ? "Descanso"
                        : "Rest"}
                  </Text>
                </View>
              ) : schedule.completed ? (
                <View style={[styles.completedStatus, { backgroundColor: C.bg }]}>
                  <Check size={13} color={C.muted} />
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
const trainFontFamily =
  Platform.OS === "ios"
    ? "System"
    : Platform.OS === "android"
      ? "sans-serif"
      : "system-ui";

const styles = StyleSheet.create({
  week: { flexDirection: "row", alignItems: "stretch", gap: 4 },
  dayTouch: { minHeight: 80, justifyContent: "center" },
  day: {
    minWidth: 44,
    minHeight: 64,
    paddingVertical: 6,
    paddingHorizontal: 1,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  currentDay: { minHeight: 80, paddingVertical: 8 },
  completedStatus: {
    position: "absolute",
    bottom: -4,
    right: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  weekday: {
    fontFamily: trainFontFamily,
    fontWeight: "400",
    fontSize: 11,
    lineHeight: 16,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  date: {
    fontFamily: trainFontFamily,
    fontWeight: "600",
    fontSize: 20,
    lineHeight: 25,
    fontVariant: ["tabular-nums"],
  },
  selectedText: { fontWeight: "700" },
  today: {
    fontFamily: trainFontFamily,
    fontWeight: "500",
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
  status: { minHeight: 14, justifyContent: "center", alignItems: "center" },
});
