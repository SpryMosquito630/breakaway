import { useLocale } from "../i18n/LocaleProvider";
import { weekdayLabel } from "../i18n/domainLabels";
import { template } from "../i18n/templates";
import { localDateKey } from "../domain/planning";
import type { ScheduleOverride } from "../domain/trainingSchedule";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, Flag } from "lucide-react-native";
import { days, type Profile } from "../domain/model";
import { useTheme } from "../theme/ThemeProvider";

type Props = {
  now: Date;
  scheduledDays: Profile["days"];
  scheduleOverrides?: ScheduleOverride[];
  matchDays?: string[];
  completedDays: Profile["days"];
  count: number;
  target: number;
  onEdit: () => void;
};

/** One schedule control; individual dates are status indicators, not tiny buttons. */
export function WeeklyCalendar({
  now,
  scheduledDays,
  scheduleOverrides,
  matchDays,
  completedDays,
  count,
  target,
  onEdit,
}: Props) {
  const { C } = useTheme();
  const { text, locale } = useLocale();
  const todayIndex = (now.getDay() + 6) % 7;
  const week = days.map((day, index) => {
    // Calendar arithmetic preserves local dates through DST and month/year changes.
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - todayIndex + index,
      12,
    );
    return {
      day,
      date,
      today: index === todayIndex,
      past: index < todayIndex,
      planned:
        !matchDays?.includes(day) &&
        (scheduleOverrides?.find((entry) => entry.date === localDateKey(date))?.kind ===
          "train" ||
          (!scheduleOverrides?.some((entry) => entry.date === localDateKey(date)) &&
            scheduledDays.includes(day))),
      complete: completedDays.includes(day),
      match: !!matchDays?.includes(day),
    };
  });
  const description = week
    .map(
      ({ date, today, planned, complete, match }) =>
        `${date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}${today ? `, ${text("today")}` : ""}, ${complete ? text("completed") : match ? text("match") : planned ? text("planned") : text("rest day")}`,
    )
    .join(". ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={template(
        "calendar.progress",
        { count, target, description },
        locale,
      )}
      accessibilityHint={text("Opens your training schedule preferences")}
      onPress={onEdit}
      style={({ pressed }) => [styles.control, { opacity: pressed ? 0.65 : 1 }]}
    >
      <View style={styles.week}>
        {week.map(({ day, date, today, past, planned, complete, match }) => (
          <View key={day} style={styles.day}>
            <Text
              numberOfLines={1}
              style={[
                styles.weekday,
                { color: today ? C.ink : C.muted },
                planned && { fontFamily: "Archivo_500Medium" },
                today && styles.todayText,
              ]}
            >
              {weekdayLabel(day, locale)}
            </Text>
            <View
              style={[
                styles.date,
                {
                  // Only today gets the reference's quiet neutral circle.
                  // Planned/rest status must not change date shading.
                  borderColor: "transparent",
                  backgroundColor: today ? C.line : "transparent",
                },
              ]}
            >
              <Text
                style={[
                  styles.dateText,
                  { color: today || past || complete ? C.ink : C.muted },
                  today && styles.todayText,
                ]}
              >
                {date.getDate()}
              </Text>
              {complete ? (
                <View
                  style={[
                    styles.completed,
                    { backgroundColor: C.green, borderColor: C.bg },
                  ]}
                >
                  <Check size={14} strokeWidth={3} color={C.onPrimary} />
                </View>
              ) : null}
              {!complete && (match || planned) ? (
                <View
                  accessible={false}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={styles.status}
                >
                  {match ? (
                    <Flag size={12} strokeWidth={2} color={C.muted} />
                  ) : (
                    <View style={[styles.planned, { backgroundColor: C.muted }]} />
                  )}
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  control: { minHeight: 80, paddingTop: 4 },
  week: { flexDirection: "row" },
  day: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: 8,
    paddingBottom: 14,
  },
  weekday: {
    fontFamily: "Archivo_400Regular",
    fontSize: 12,
    lineHeight: 16,
    maxWidth: "100%",
  },
  date: {
    minWidth: 36,
    minHeight: 36,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  dateText: {
    fontFamily: "Archivo_500Medium",
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ["tabular-nums"],
  },
  todayText: { fontFamily: "Archivo_600SemiBold" },
  status: {
    position: "absolute",
    bottom: -14,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  planned: { width: 12, height: 2, borderRadius: 1 },
  completed: {
    position: "absolute",
    bottom: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
