import { useLayoutEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flame,
  Moon,
  Share2,
  Users,
  X,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import {
  streakCopy,
  streakCountLabel,
  streakDeadline,
  streakShareMessage,
} from "../i18n/streak";
import { useTrainingStreak } from "../social/useTrainingStreak";
import { trainingStreakMonth, trainingStreakStatus } from "../social/trainingStreak";
import { shareAchievement } from "../social/shareAchievement";
import { useApp } from "../state/AppState";
import { useSocial } from "../social/SocialProvider";
import { Button } from "../components/ui";
import { haptic } from "../utils/haptics";

export function TrainingStreakScreen({ navigation }: { navigation: any }) {
  const { C, s, isDark } = useTheme();
  const { locale } = useLocale();
  const streak = useTrainingStreak();
  const { savedData, lifetimeClock } = useApp();
  const social = useSocial();
  const inset = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const [tab, setTab] = useState<"personal" | "friends">("personal");
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12),
  );
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState(false);
  const now = lifetimeClock;
  const calendar = useMemo(
    () => trainingStreakMonth(streak.days, month, savedData.profile.days, now),
    [streak.days, month, savedData.profile.days, now],
  );
  const status = trainingStreakStatus(
    streak.todayDone,
    streak.current,
    savedData.profile.days,
    now,
  );
  const earliest =
    streak.days[0]?.slice(0, 7) ??
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const canPrevious = monthKey > earliest;
  const canNext =
    month.getFullYear() < now.getFullYear() ||
    (month.getFullYear() === now.getFullYear() && month.getMonth() < now.getMonth());
  const compact = width < 360 || fontScale > 1.25;
  const copy = (key: Parameters<typeof streakCopy>[0]) => streakCopy(key, locale);
  const statusMessage =
    status.minutesLeft !== null
      ? streakDeadline(status.minutesLeft, status.kind === "due", locale)
      : copy(status.kind);
  async function share() {
    if (sharing) return;
    haptic("light");
    setSharing(true);
    setShareError(false);
    try {
      await shareAchievement(
        copy("title"),
        streakShareMessage(streak.current, streak.longest, locale),
      );
    } catch {
      setShareError(true);
    } finally {
      setSharing(false);
    }
  }
  useLayoutEffect(() => {
    navigation.setOptions({
      title: streakCopy("title", locale),
      headerTitleAlign: "center",
      headerStyle: { backgroundColor: C.flare },
      headerTintColor: C.onFlare,
      headerTitleStyle: {
        fontFamily: systemFontFamily,
        fontWeight: "700",
        color: C.onFlare,
      },
      statusBarStyle: isDark ? "dark" : "light",
      headerLeft: () => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={socialCopy("close", locale)}
          onPress={() => {
            haptic("light");
            navigation.goBack();
          }}
          style={styles.headerAction}
        >
          <X color={C.onFlare} size={27} />
        </Pressable>
      ),
      headerRight: () => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={streakCopy("share", locale)}
          accessibilityState={{ disabled: sharing, busy: sharing }}
          disabled={sharing}
          onPress={() => {
            void share();
          }}
          style={[styles.headerAction, { opacity: sharing ? 0.5 : 1 }]}
        >
          <Share2 color={C.onFlare} size={24} />
        </Pressable>
      ),
    });
  }, [navigation, C, isDark, locale, streak.current, streak.longest, sharing]);
  const goToTrain = () => navigation.navigate("Main", { screen: "Today" });
  return (
    <View style={[styles.root, { backgroundColor: C.bg }]}>
      <View
        accessibilityRole="tablist"
        style={[styles.tabs, { backgroundColor: C.flare }]}
      >
        {(["personal", "friends"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === item }}
            onPress={() => {
              if (tab !== item) haptic("selection");
              setTab(item);
            }}
            style={[
              styles.tab,
              { borderBottomColor: tab === item ? C.onFlare : "transparent" },
            ]}
          >
            <Text style={[styles.tabText, { color: C.onFlare }]}>{copy(item)}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: Math.max(inset.bottom, 24) }}
      >
        {shareError ? (
          <Text
            accessibilityRole="alert"
            style={[s.body, styles.error, { color: C.danger }]}
          >
            {copy("shareError")}
          </Text>
        ) : null}
        {tab === "personal" ? (
          <>
            <View style={[styles.hero, { backgroundColor: C.flare }]}>
              <View style={styles.heroTop}>
                <View style={styles.heroNumberGroup}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.55}
                    maxFontSizeMultiplier={1.4}
                    style={[
                      styles.heroNumber,
                      {
                        color: C.onFlare,
                        fontSize: compact ? 78 : 96,
                        lineHeight: compact ? 90 : 110,
                      },
                    ]}
                  >
                    {streak.current}
                  </Text>
                  <Text style={[styles.heroLabel, { color: C.onFlare }]}>
                    {streakCountLabel(streak.current, locale)}
                  </Text>
                </View>
                <Flame
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                  size={compact ? 84 : 116}
                  strokeWidth={1.25}
                  color={C.onFlare}
                  fill={`${C.onFlare}22`}
                />
              </View>
              <View style={[styles.statusCard, { backgroundColor: C.bg }]}>
                <View style={styles.statusTextRow}>
                  {status.kind === "done" ? (
                    <Check size={27} color={C.flare} />
                  ) : status.kind === "rest" ? (
                    <Moon size={27} color={C.flare} />
                  ) : (
                    <Clock3 size={27} color={C.flare} />
                  )}
                  <Text style={[s.body, styles.statusText]}>{statusMessage}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    haptic("light");
                    goToTrain();
                  }}
                  style={styles.extendAction}
                >
                  <Text style={[styles.actionText, { color: C.flare }]}>
                    {copy(streak.todayDone ? "train" : "extend")}
                  </Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.history}>
              <View style={styles.monthHeader}>
                <Text accessibilityRole="header" style={[s.h2, styles.monthTitle]}>
                  {month.toLocaleDateString(locale, { month: "long", year: "numeric" })}
                </Text>
                <View style={styles.monthControls}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={copy("previousMonth")}
                    accessibilityState={{ disabled: !canPrevious }}
                    disabled={!canPrevious}
                    onPress={() => {
                      haptic("selection");
                      setMonth(
                        new Date(month.getFullYear(), month.getMonth() - 1, 1, 12),
                      );
                    }}
                    style={[styles.monthArrow, { opacity: canPrevious ? 1 : 0.3 }]}
                  >
                    <ChevronLeft size={26} color={C.ink} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={copy("nextMonth")}
                    accessibilityState={{ disabled: !canNext }}
                    disabled={!canNext}
                    onPress={() => {
                      haptic("selection");
                      setMonth(
                        new Date(month.getFullYear(), month.getMonth() + 1, 1, 12),
                      );
                    }}
                    style={[styles.monthArrow, { opacity: canNext ? 1 : 0.3 }]}
                  >
                    <ChevronRight size={26} color={C.ink} />
                  </Pressable>
                </View>
              </View>
              <View style={[styles.stats, fontScale > 1.25 && styles.statsStack]}>
                {[
                  {
                    label: copy("practiced"),
                    count: calendar.practiced,
                    Icon: Check,
                    color: C.flare,
                  },
                  {
                    label: copy("restDays"),
                    count: calendar.restDays,
                    Icon: Moon,
                    color: C.green,
                  },
                ].map(({ label, count, Icon, color }) => (
                  <View key={label} style={[styles.stat, { borderColor: C.lineStrong }]}>
                    <Icon size={22} color={color} />
                    <View style={styles.statText}>
                      <Text style={[s.h2, { fontVariant: ["tabular-nums"] }]}>
                        {count}
                      </Text>
                      <Text style={s.small}>{label}</Text>
                    </View>
                  </View>
                ))}
              </View>
              <View style={[styles.calendar, { borderColor: C.lineStrong }]}>
                <View style={styles.calendarRow}>
                  {Array.from({ length: 7 }, (_, index) => (
                    <View key={index} style={styles.cell}>
                      <Text style={[s.small, styles.weekday]}>
                        {new Date(2026, 10, 1 + index, 12)
                          .toLocaleDateString(locale, { weekday: "short" })
                          .replace(/\.$/, "")}
                      </Text>
                    </View>
                  ))}
                </View>
                {Array.from({ length: calendar.cells.length / 7 }, (_, week) => (
                  <View key={week} style={styles.calendarRow}>
                    {calendar.cells.slice(week * 7, week * 7 + 7).map((cell, index) => (
                      <View key={cell?.day ?? `blank-${index}`} style={styles.cell}>
                        {cell ? (
                          <View
                            accessible
                            accessibilityLabel={`${cell.date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, ${cell.today ? `${copy("today")}, ` : ""}${cell.active ? socialCopy("practiceRecorded", locale) : cell.future ? copy("upcoming") : cell.rest ? copy("restDay") : socialCopy("noPracticeRecorded", locale)}`}
                            style={[
                              styles.day,
                              {
                                backgroundColor: cell.active
                                  ? C.flare
                                  : cell.today
                                    ? C.soft
                                    : "transparent",
                                borderColor: cell.today ? C.ink : "transparent",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayNumber,
                                {
                                  color: cell.active
                                    ? C.onFlare
                                    : cell.future
                                      ? C.muted
                                      : C.ink,
                                },
                              ]}
                            >
                              {cell.date.getDate()}
                            </Text>
                            {cell.rest && !cell.active && !cell.future ? (
                              <View
                                style={[styles.restDot, { backgroundColor: C.green }]}
                              />
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
              <Text style={[s.small, { textAlign: "center" }]}>
                {socialCopy("longestStreak", locale)}: {streak.longest}
              </Text>
              {streak.error ? (
                <View style={{ gap: 12 }}>
                  <Text accessibilityRole="alert" style={s.body}>
                    {socialCopy("streakError", locale)}
                  </Text>
                  <Button
                    label={socialCopy("retry", locale)}
                    onPress={() => {
                      void streak.retry();
                    }}
                  />
                </View>
              ) : null}
            </View>
          </>
        ) : (
          <View style={styles.friends}>
            <Users size={64} color={C.flare} strokeWidth={1.4} />
            <Text accessibilityRole="header" style={[s.h2, styles.center]}>
              {copy("friendsTitle")}
            </Text>
            <Text style={[s.body, styles.center]}>{copy("friendsBody")}</Text>
            <Button
              label={copy("league")}
              onPress={() => navigation.navigate("Main", { screen: "League" })}
            />
            {social.connection.configured &&
            social.connection.eligible &&
            social.connection.user?.verified ? (
              <Button
                label={copy("following")}
                kind="secondary"
                onPress={() =>
                  navigation.navigate("PlayerConnections", { kind: "following" })
                }
              />
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  headerAction: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  tabs: { flexDirection: "row" },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 16,
    borderBottomWidth: 3,
  },
  tabText: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 14,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  hero: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, gap: 24 },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroNumberGroup: { flex: 1, gap: 4 },
  heroNumber: {
    fontFamily: systemFontFamily,
    fontWeight: "800",
    letterSpacing: -2,
    fontVariant: ["tabular-nums"],
  },
  heroLabel: { fontFamily: systemFontFamily, fontWeight: "700", fontSize: 23 },
  statusCard: { borderRadius: 16, padding: 20, gap: 4 },
  statusTextRow: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  statusText: { flex: 1, fontSize: 17, lineHeight: 26 },
  extendAction: {
    minHeight: 48,
    justifyContent: "center",
    paddingVertical: 12,
    paddingLeft: 43,
    alignSelf: "stretch",
  },
  actionText: {
    fontFamily: systemFontFamily,
    fontSize: 15,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  history: { paddingHorizontal: 16, paddingTop: 12, gap: 16 },
  monthHeader: { flexDirection: "row", alignItems: "center", gap: 4 },
  monthTitle: { flex: 1, textTransform: "capitalize" },
  monthControls: { flexDirection: "row" },
  monthArrow: {
    minHeight: 48,
    width: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flexDirection: "row", gap: 12 },
  statsStack: { flexDirection: "column" },
  stat: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  statText: { flex: 1, gap: 2 },
  calendar: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 16,
    gap: 8,
  },
  calendarRow: { flexDirection: "row", alignItems: "stretch" },
  cell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
    minWidth: 0,
  },
  weekday: { textAlign: "center", fontWeight: "600", fontSize: 11 },
  day: {
    minHeight: 38,
    minWidth: 32,
    paddingHorizontal: 2,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    marginHorizontal: 1,
  },
  dayNumber: {
    fontFamily: systemFontFamily,
    fontWeight: "600",
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  restDot: { height: 3, width: 3, borderRadius: 2, position: "absolute", bottom: 3 },
  friends: { padding: 28, gap: 20, alignItems: "stretch" },
  center: { textAlign: "center" },
  error: { padding: 16 },
});
