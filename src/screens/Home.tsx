import { programName } from "../i18n/presentProgram";
import { drillName } from "../i18n/drillNames";
import { template, countLabel } from "../i18n/templates";
import {
  goalLabel,
  weekdayLabel,
  spaceLabel,
  experienceLabel,
} from "../i18n/domainLabels";
import { useLocale } from "../i18n/LocaleProvider";
import {
  sessionFocusLabel,
  sessionPositionLabel,
  plannedSessionLabel,
} from "../i18n/trainingPresentation";
import { nextScheduledDate, scheduleForDate } from "../domain/trainingSchedule";
import { TrainingProgramSection } from "../components/TrainingProgramSection";
import {
  programCatalog,
  programDefinition,
  programProgress,
} from "../domain/trainingProgram";
import { DEVELOPER_FEATURES } from "../config/features";
import { trainingPlanToday, profileForToday } from "../domain/training";
import { haptic } from "../utils/haptics";
import { Text, View, Pressable, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { ArrowRight, ArrowLeftRight, CalendarDays } from "lucide-react-native";
import { useApp } from "../state/AppState";
import { days, time, getDrillDuration } from "../domain/model";
import {
  sessionForToday,
  sessionMinutesToday,
  todayOverride,
} from "../domain/sessionTime";
import { useLocalDay } from "../hooks/useLocalDay";
import { WeeklyCalendar } from "../components/WeeklyCalendar";
import { trainHero } from "../data/train-hero";
import { getInAppDrillDemo } from "../data/drill-demos";
import { drillPhotos } from "../data/drill-media";
import {
  Page,
  Note,
  IconButton,
  DrillRow,
  SettingRow,
  Disclosure,
  Button,
} from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import {
  adaptDrill,
  planForDate,
  weeklyProgress,
  nextTrainingDate,
} from "../domain/planning";
export function Today({ navigation }: { navigation: any }) {
  const { data, update, catalog: drills } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const now = useLocalDay();
  const override = todayOverride(data, now);
  const minutes = sessionMinutesToday(data, now);
  const progress = weeklyProgress(data.history, data.profile, now);
  const catalog = programCatalog(
    data,
    drills.map((d) => {
      const earned = adaptDrill(d, data.history);
      const snapshot = data.active?.snapshots?.[d.id];
      const variant = snapshot
        ? d.variants?.find((v) => v.difficulty === snapshot.difficulty)
        : undefined;
      return variant ? { ...d, ...variant } : earned;
    }),
    now,
  );
  const ids = data.active?.ids ?? trainingPlanToday(data, catalog, now);
  const profile = profileForToday(data, now);
  const today = days[(now.getDay() + 6) % 7];
  const restDay =
    !data.active &&
    !progress.doneToday &&
    !override &&
    !scheduleForDate(data, now).planned;
  const nextDate = nextScheduledDate(data, now) ?? now;
  const nextLabel = nextDate.toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const start = () => {
    if (!data.active && !ids.length) {
      navigation.navigate("TrainingPlanner");
      return;
    }
    haptic("medium");
    if (!data.active)
      update((st) => ({
        ...st,
        active: sessionForToday(st, catalog, new Date()),
      }));
    navigation.navigate("Practice");
  };
  const duration = time(data.active?.duration ?? getDrillDuration(minutes, ids.length));
  const plannedTime = plannedSessionLabel(data, locale, now);
  const position = sessionPositionLabel(data, locale);
  const firstDemo = ids.length ? getInAppDrillDemo(ids[0]) : undefined;
  const firstPhoto = ids.length ? drillPhotos[ids[0]] : undefined;
  return (
    <Page contentStyle={styles.todayContent}>
      {data.trainingRecoveryNotice ? (
        <View style={{ gap: 8 }}>
          <Note>{data.trainingRecoveryNotice}</Note>
          <Button
            kind="secondary"
            label={text("Dismiss recovery notice")}
            onPress={() => update((st) => ({ ...st, trainingRecoveryNotice: undefined }))}
          />
        </View>
      ) : null}
      <View style={[styles.session, { backgroundColor: C.deep }]}>
        <View style={styles.sessionSummary}>
          <View style={styles.sessionCopy}>
            <Text
              accessibilityRole="header"
              style={[styles.sessionTitle, { color: C.onDeep }]}
            >
              {data.active
                ? text("Continue practice")
                : progress.doneToday
                  ? text("Done for today")
                  : sessionFocusLabel(data, locale, now)}
            </Text>
            <View style={styles.sessionDetails}>
              {position ? (
                <Text style={[styles.sessionStatus, { color: C.onDeep }]}>
                  {position}
                </Text>
              ) : null}
              <Text style={[styles.sessionStatus, { color: C.onDeep }]}>
                {data.active
                  ? data.active.running
                    ? text("Session in progress")
                    : text("Paused session")
                  : progress.doneToday
                    ? text("Session complete")
                    : override || scheduleForDate(data, now).planned
                      ? text("Today")
                      : template("home.next", { date: nextLabel }, locale)}
              </Text>
              <Text style={[styles.sessionMetadata, { color: C.onDeep }]}>
                {data.active
                  ? template(
                      "home.active",
                      {
                        time: time(data.active.elapsed),
                        index: data.active.index + 1,
                        total: data.active.ids.length,
                      },
                      locale,
                    )
                  : `${plannedTime} · ${countLabel(ids.length, "drills", locale)}`}
              </Text>
              {data.active ? (
                <Text style={[styles.sessionMetadata, { color: C.onDeep }]}>
                  {plannedTime}
                </Text>
              ) : null}
            </View>
          </View>
          <Image
            source={firstDemo?.poster ?? firstPhoto?.source ?? trainHero.source}
            contentFit="cover"
            contentPosition="top"
            style={styles.sessionImage}
            accessibilityLabel={
              firstDemo?.description ?? firstPhoto?.description ?? trainHero.description
            }
          />
        </View>
        <View style={styles.sessionAction}>
          <Pressable
            accessibilityRole="button"
            onPress={start}
            style={({ pressed }) => ({
              minHeight: 52,
              alignSelf: "stretch",
              justifyContent: "space-between",
              backgroundColor: C.lime,
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text
              style={{
                fontFamily: "Archivo_600SemiBold",
                fontSize: 15,
                lineHeight: 22,
                flexShrink: 1,
                color: C.onLime,
              }}
            >
              {data.active
                ? text("Resume")
                : !ids.length
                  ? text("Review setup")
                  : progress.doneToday
                    ? text("Train again")
                    : !profile.days.includes(today)
                      ? text("Train now")
                      : text("Start session")}
            </Text>
            <ArrowRight size={18} strokeWidth={1.5} color={C.onLime} />
          </Pressable>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" style={s.h2}>
          {text("This week")}
        </Text>
        <WeeklyCalendar
          now={now}
          scheduledDays={profile.days}
          scheduleOverrides={data.trainingPreferences?.scheduleOverrides}
          matchDays={data.trainingPreferences?.matchDays}
          completedDays={progress.completedDays}
          count={progress.count}
          target={progress.target}
          onEdit={() => {
            haptic("selection");
            navigation.navigate("TrainingPlanner");
          }}
        />
      </View>
      <View>
        <View style={styles.drillHeading}>
          <Text
            accessibilityRole="header"
            style={s.h2}
          >{`${restDay ? text("Next session’s drills") : text("Today’s drills")} · ${ids.length}`}</Text>
        </View>
        {!ids.length ? (
          <Text style={s.body}>
            {text("Update today’s check-in or choose a playlist for your equipment.")}
          </Text>
        ) : null}
        {ids.map((id) => (
          <DrillRow
            key={id}
            showArtworkPlayBadge={false}
            duration={duration}
            drill={catalog.find((d) => d.id === id)!}
            onPress={() => navigation.navigate("Detail", { id })}
          />
        ))}
      </View>
      {DEVELOPER_FEATURES ? (
        <SettingRow
          label={text("Video replay (developer)")}
          onPress={() => navigation.navigate("Replay")}
        />
      ) : null}
    </Page>
  );
}
export function Plan({ navigation }: { navigation: any }) {
  const { data, catalog: drills } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const catalog = programCatalog(
    data,
    drills.map((d) => adaptDrill(d, data.history)),
  );
  const ids = trainingPlanToday({ ...data, dailyReadiness: undefined }, catalog);
  const p = data.profile;
  const duration = time(getDrillDuration(p.minutes, ids.length));
  return (
    <Page>
      <View style={s.group}>
        <SettingRow
          label={goalLabel(p.goal, locale)}
          value={`${experienceLabel(p.experience, locale)} · ${spaceLabel(p.space, locale)}`}
          onPress={() => navigation.navigate("Preferences", { section: "goal" })}
        />
        <SettingRow
          icon={CalendarDays}
          label={template("home.sessionLength", { minutes: p.minutes }, locale)}
          value={p.days.map((day) => weekdayLabel(day, locale)).join(" · ")}
          onPress={() => {
            navigation.navigate("Preferences", { section: "schedule" });
          }}
        />
      </View>
      <Button
        kind="secondary"
        label={text("Weekly planner")}
        onPress={() => navigation.navigate("TrainingPlanner")}
      />
      <TrainingProgramSection />
      <View style={{ gap: 8 }}>
        <Text style={s.h2}>{text("Session drills")}</Text>
        <Text style={s.small}>
          {data.planCustomized
            ? text("Your custom plan")
            : data.trainingProgram &&
                !data.trainingProgram.paused &&
                !programProgress(data)?.complete
              ? template(
                  "home.programTasks",
                  {
                    name: programName(data.trainingProgram?.id, locale),
                    week: (programProgress(data)?.week ?? 0) + 1,
                  },
                  locale,
                )
              : template(
                  "home.rotation",
                  {
                    day: weekdayLabel(
                      days[(nextTrainingDate(p).getDay() + 6) % 7],
                      locale,
                    ),
                  },
                  locale,
                )}{" "}
          {text("· 2-minute warm-up")}
        </Text>
        {ids.map((id, i) => (
          <DrillRow
            key={`${id}-${i}`}
            drill={catalog.find((d) => d.id === id)!}
            duration={duration}
            onPress={() => navigation.navigate("Detail", { id })}
            trailing={
              <IconButton
                feedback="light"
                icon={ArrowLeftRight}
                label={template(
                  "drill.swap",
                  {
                    name: drillName(
                      drills.find((d) => d.id === id)!,
                      locale,
                    ),
                  },
                  locale,
                )}
                onPress={() => navigation.navigate("Replace", { index: i, mode: "plan" })}
              />
            }
          />
        ))}
      </View>
      <Disclosure label={text("Weekly schedule")}>
        <View style={s.group}>
          {days.map((d, index) => {
            const date = new Date();
            date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + index);
            const status = scheduleForDate(data, date);
            return (
              <View
                key={d}
                style={{
                  paddingHorizontal: 16,
                  minHeight: 44,
                  flexDirection: "row",
                  alignItems: "center",
                  borderBottomWidth: 1,
                  borderColor: C.line,
                }}
              >
                <Text style={[s.body, { width: 52, color: C.ink }]}>
                  {weekdayLabel(d, locale)}
                </Text>
                <Text
                  style={[
                    s.small,
                    { flex: 1, color: status.planned ? C.green : C.muted },
                  ]}
                >
                  {status.match
                    ? text("Match")
                    : status.planned
                      ? trainingPlanToday(data, catalog, date)
                          .map((id) =>
                            catalog.find((drill) => drill.id === id)
                              ? drillName(
                                  catalog.find((drill) => drill.id === id)!,
                                  locale,
                                )
                              : undefined,
                          )
                          .join(" · ")
                      : text("Rest")}
                </Text>
              </View>
            );
          })}
        </View>
      </Disclosure>
    </Page>
  );
}

const styles = StyleSheet.create({
  todayContent: { gap: 24, paddingTop: 8, paddingBottom: 24 },
  session: { borderRadius: 16, overflow: "hidden" },
  sessionSummary: { flexDirection: "row", minHeight: 128 },
  sessionCopy: { flex: 1, minWidth: 0, padding: 16, gap: 12, justifyContent: "center" },
  sessionDetails: { gap: 4 },
  sessionStatus: { fontFamily: "Archivo_500Medium", fontSize: 13, lineHeight: 19 },
  sessionTitle: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 0,
  },
  sessionMetadata: {
    fontFamily: "Archivo_400Regular",
    fontSize: 13,
    lineHeight: 19,
    fontVariant: ["tabular-nums"],
  },
  sessionImage: { width: "30%", alignSelf: "stretch", minHeight: 128 },
  sessionAction: { padding: 16, paddingTop: 0 },
  drillHeading: { paddingBottom: 8 },
});
