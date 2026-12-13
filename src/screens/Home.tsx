import Svg, { Path } from "react-native-svg";
import {
  trainingWeekPlanCopy,
  trainingDrillMinutes,
  translatedTrainingPosition,
} from "../i18n/trainingWeekPlan";
import { useState } from "react";
import { TrainingWeekSelector } from "../components/TrainingWeekSelector";
import {
  currentTrainingWeek,
  projectTrainingDay,
  trainingPositionLabel,
  positionProgramId,
  canEnrollPositionProgram,
  enrollPositionProgram,
} from "../domain/trainingWeekPlan";
import { trainingChecklistCopy } from "../i18n/trainingChecklist";
import { trainingChecklist } from "../domain/trainingChecklist";
import { programName } from "../i18n/presentProgram";
import { drillName } from "../i18n/drillNames";
import { template } from "../i18n/templates";
import {
  goalLabel,
  weekdayLabel,
  spaceLabel,
  experienceLabel,
} from "../i18n/domainLabels";
import { useLocale } from "../i18n/LocaleProvider";
import { scheduleForDate } from "../domain/trainingSchedule";
import { TrainingProgramSection } from "../components/TrainingProgramSection";
import { programCatalog, programProgress } from "../domain/trainingProgram";
import { DEVELOPER_FEATURES } from "../config/features";
import { trainingPlanToday, profileForToday } from "../domain/training";
import { haptic } from "../utils/haptics";
import {
  Text,
  View,
  Pressable,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from "react-native";
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  Play,
  ArrowRight,
  CircleDot,
  Minus,
  SlidersHorizontal,
  LockKeyhole,
} from "lucide-react-native";
import { useApp } from "../state/AppState";
import { days, time, getDrillDuration } from "../domain/model";
import { sessionForToday, sessionMinutesToday } from "../domain/sessionTime";
import { useLocalDay } from "../hooks/useLocalDay";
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
import { adaptDrill, localDateKey, nextTrainingDate } from "../domain/planning";
export function Today({ navigation }: { navigation: any }) {
  const { data, update, catalog: drills } = useApp();
  const { C } = useTheme();
  const { text, locale } = useLocale();
  // The day hook invalidates calendar boundaries; evidence uses the current wall
  // clock so a saved result arriving while this screen stays mounted is visible.
  const localDay = useLocalDay();
  const now = new Date(Math.max(localDay.getTime(), Date.now()));
  const [selectedKey, setSelectedKey] = useState<string>();
  const { width, fontScale } = useWindowDimensions();
  const compactFlow = width < 360 || fontScale > 1.2;
  const week = currentTrainingWeek(now);
  const todayKey = localDateKey(now);
  const dateKey =
    selectedKey && week.some((date) => localDateKey(date) === selectedKey)
      ? selectedKey
      : todayKey;
  const selectedDate = new Date(`${dateKey}T12:00:00`);
  const day = projectTrainingDay(data, drills, selectedDate, now);
  const isToday = day.kind === "today";
  const schedule = scheduleForDate(data, selectedDate, now);
  const copy = trainingChecklistCopy(locale);
  const labels = trainingWeekPlanCopy(locale);
  const catalog = programCatalog(
    data,
    drills.map((drill) => adaptDrill(drill, data.history)),
    now,
  );
  const checklist = trainingChecklist(data, day.ids, now);
  const resting = isToday && !day.planned;
  const rows = resting
    ? []
    : day.kind === "past"
      ? day.history.flatMap((entry) =>
          (entry.drills ?? []).map((result, index) => ({
            ...result,
            index,
            key: `${entry.id}:${index}`,
          })),
        )
      : (isToday ? checklist.rows : day.ids.map((id, index) => ({ id, index }))).map(
          ({ id, index }) => ({
            id,
            index,
            key: `${id}:${index}`,
            status: isToday ? (checklist.rows[index]?.status ?? "upcoming") : "upcoming",
            seconds: isToday ? (checklist.rows[index]?.seconds ?? 0) : 0,
          }),
        );
  const actualDrills = rows.flatMap((row) => {
    const base = catalog.find((drill) => drill.id === row.id);
    return base ? [base] : [];
  });
  const skills = [
    ...new Set(
      actualDrills.map((drill) =>
        goalLabel(drill.skill as Parameters<typeof goalLabel>[0], locale),
      ),
    ),
  ].slice(0, 2);
  const focus = skills.join(locale === "es" ? " y " : " & ");
  const statusTitle =
    !day.planned && day.kind !== "past"
      ? schedule.match
        ? labels.match
        : labels.rest
      : isToday && checklist.history
        ? copy.saved
        : focus || (isToday ? copy.currentSession : labels.savedSessions);
  const progress = programProgress(data, now);
  const activeProgram =
    data.trainingProgram && !data.trainingProgram.paused && !data.planCustomized
      ? data.trainingProgram
      : undefined;
  const position = trainingPositionLabel(data);
  const shownPosition = locale === "es" ? translatedTrainingPosition(position) : position;
  const headerTitle = activeProgram
    ? activeProgram.id === positionProgramId(data)
      ? labels.plan(shownPosition)
      : labels.program(programName(activeProgram.id, locale))
    : labels.plan(shownPosition === "Player" ? undefined : shownPosition);
  const weekLabel =
    activeProgram && !progress?.complete
      ? labels.week((progress?.week ?? 0) + 1)
      : undefined;
  const savedSeconds = day.history.reduce((total, entry) => total + entry.seconds, 0);
  const durationMinutes =
    isToday && data.active
      ? Math.round((120 + data.active.duration * data.active.ids.length) / 60)
      : day.kind === "past" || (isToday && checklist.history)
        ? Math.round((isToday ? (checklist.history?.seconds ?? 0) : savedSeconds) / 60)
        : sessionMinutesToday({ ...data, active: null }, selectedDate);
  const completed =
    day.kind === "past"
      ? rows.filter((row) => row.status === "done").length
      : isToday
        ? checklist.completed
        : 0;
  const total = isToday ? checklist.total : rows.length;
  const start = () => {
    if (!isToday || !day.ids.length) return;
    haptic("medium");
    update((current) => ({
      ...current,
      active: sessionForToday(current, catalog, new Date()),
    }));
    navigation.navigate("Practice");
  };
  const openProgram = () => {
    haptic("selection");
    navigation.navigate("TrainingProgram");
  };
  return (
    <Page contentStyle={styles.todayContent}>
      {data.trainingRecoveryNotice ? (
        <View style={{ gap: 8 }}>
          <Note>{data.trainingRecoveryNotice}</Note>
          <Button
            kind="secondary"
            label={text("Dismiss recovery notice")}
            onPress={() =>
              update((current) => ({ ...current, trainingRecoveryNotice: undefined }))
            }
          />
        </View>
      ) : null}
      <View style={styles.planWeekGroup}>
        <View style={styles.programHeading}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${headerTitle}${weekLabel ? ` · ${weekLabel}` : ""} · ${copy.viewProgram}`}
            onPress={openProgram}
            style={styles.programLink}
          >
            <View style={styles.programTitleLine}>
              <Text
                accessibilityRole="header"
                style={[styles.programTitle, { color: C.green, maxWidth: "100%" }]}
              >
                {headerTitle}
              </Text>
              {weekLabel ? (
                <Text style={[styles.metadata, { color: C.muted }]}>{weekLabel}</Text>
              ) : null}
            </View>
            {(activeProgram && progress?.complete) || data.planCustomized ? (
              <Text style={[styles.metadata, { color: C.muted }]}>
                {data.planCustomized ? text("Your custom plan") : labels.complete}
              </Text>
            ) : null}
          </Pressable>
        </View>
        <View style={styles.scheduleSection}>
          <View style={styles.scheduleHeading}>
            <Text
              accessibilityRole="header"
              style={[styles.sectionLabel, { color: C.muted }]}
            >
              {text("This week")}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                haptic("selection");
                if (!isToday) setSelectedKey(undefined);
                else
                  navigation.navigate("TrainingPlanner", {
                    section: "today",
                    customize: true,
                  });
              }}
              style={({ pressed }) => [
                styles.textAction,
                !isToday && styles.returnToday,
                {
                  backgroundColor: !isToday ? C.lime : "transparent",
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              {isToday ? (
                <SlidersHorizontal size={17} strokeWidth={1.5} color={C.muted} />
              ) : null}
              <Text style={[styles.actionLabel, { color: isToday ? C.muted : C.onLime }]}>
                {isToday ? labels.customize : labels.backToday}
              </Text>
            </Pressable>
          </View>
          <TrainingWeekSelector
            data={data}
            now={now}
            selected={dateKey}
            onSelect={(date) => {
              setSelectedKey(
                localDateKey(date) === todayKey ? undefined : localDateKey(date),
              );
            }}
          />
        </View>
      </View>
      <View style={[styles.summary, { backgroundColor: C.white, borderColor: C.line }]}>
        {!isToday ? (
          <View style={styles.dateLine}>
            <Text style={[styles.sessionDate, { color: C.trainingDate }]}>
              {selectedDate.toLocaleDateString(locale, {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </Text>
            <View style={[styles.previewBadge, { borderColor: C.line }]}>
              <Text style={[styles.previewLabel, { color: C.muted }]}>
                {day.kind === "past" ? labels.past : labels.upcoming}
              </Text>
            </View>
          </View>
        ) : null}
        <Text accessibilityRole="header" style={[styles.focusTitle, { color: C.ink }]}>
          {statusTitle}
        </Text>
        {rows.length ? (
          <Text style={[styles.metadata, { color: C.muted }]}>
            {labels.minutes(durationMinutes)} · {labels.drills(total)}
            {day.kind === "past" || (isToday && checklist.history)
              ? ` · ${labels.logged}`
              : ""}
          </Text>
        ) : null}
        {rows.length ? (
          <View style={styles.progressHeading}>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={copy.drillsDone(completed, total)}
              accessibilityValue={{ min: 0, max: total, now: completed }}
              style={[styles.progressTrack, { backgroundColor: C.line }]}
            >
              <View
                style={{
                  height: 6,
                  width: `${isToday && completed === 0 ? 5 : Math.min(1, completed / total) * 100}%`,
                  backgroundColor: isToday ? C.green : C.muted,
                  borderRadius: 3,
                }}
              />
            </View>
            <Text style={[styles.metadata, { color: C.muted }]}>
              {completed}/{total}
            </Text>
          </View>
        ) : null}
      </View>
      {resting ? (
        <View style={{ gap: 8 }}>
          {!rows.length ? (
            <Text style={[styles.metadata, { color: C.muted }]}>{labels.restNote}</Text>
          ) : null}
        </View>
      ) : null}
      {rows.length || day.kind === "past" ? (
        <View>
          {rows.map((row, flowIndex) => {
            const base = catalog.find((drill) => drill.id === row.id);
            const snapshot = isToday ? data.active?.snapshots?.[row.id] : undefined;
            const drill =
              base && snapshot?.name ? { ...base, name: snapshot.name } : base;
            const primary = isToday && row.index === checklist.nextIndex;
            const recorded = ["done", "partial", "skipped"].includes(row.status);
            const rowTime = recorded
              ? `${trainingDrillMinutes(row.seconds, locale, true)} · ${copy[row.status as "done" | "partial" | "skipped"]}`
              : trainingDrillMinutes(day.duration, locale);
            const name = drill ? drillName(drill, locale) : labels.archived;
            const review =
              primary && data.active?.phase === "timer" && data.active.remaining <= 0;
            const continuing = primary && data.active?.phase === "timer" && !review;
            const actionLabel = review
              ? copy.reviewAction
              : continuing
                ? copy.continueAction
                : copy.startDrill;
            const actionDescription = review
              ? copy.finish
              : continuing
                ? copy.resume
                : copy.prepare;
            const callout = primary ? (
              <View
                style={[
                  styles.currentCallout,
                  compactFlow ? styles.stackedCallout : styles.inlineCallout,
                  { backgroundColor: C.lime },
                ]}
              >
                <View
                  pointerEvents="none"
                  style={
                    compactFlow ? styles.calloutBottomHolder : styles.calloutLeftHolder
                  }
                >
                  <Svg
                    accessible={false}
                    width={compactFlow ? 12 : 10}
                    height={compactFlow ? 8 : 12}
                    viewBox={compactFlow ? "0 0 12 8" : "0 0 10 12"}
                  >
                    <Path
                      d={
                        compactFlow
                          ? "M0 0 C3 1 3 2.5 4.5 6 C5 7.3 5.3 8 6 8 C6.7 8 7 7.3 7.5 6 C9 2.5 9 1 12 0 Z"
                          : "M10 0 C8 3 6 3 2 4.5 C0.7 5 0 5.3 0 6 C0 6.7 0.7 7 2 7.5 C6 9 8 9 10 12 Z"
                      }
                      fill={C.lime}
                    />
                  </Svg>
                </View>
                <Text style={[styles.calloutLabel, { color: C.onLime }]}>
                  {actionLabel}
                </Text>
              </View>
            ) : null;
            const node = (
              <View
                style={[
                  styles.flowNode,
                  primary && styles.currentNode,
                  {
                    backgroundColor: primary
                      ? C.lime
                      : row.status === "done"
                        ? C.trainingDate
                        : C.bg,
                    borderColor: primary
                      ? C.lime
                      : row.status === "done"
                        ? C.trainingDate
                        : C.muted,
                  },
                ]}
              >
                {primary ? (
                  review ? (
                    <ArrowRight size={25} color={C.onLime} strokeWidth={1.8} />
                  ) : (
                    <Play size={25} color={C.onLime} fill={C.onLime} strokeWidth={1.5} />
                  )
                ) : row.status === "done" ? (
                  <Check size={21} color={C.bg} strokeWidth={2} />
                ) : row.status === "partial" ? (
                  <CircleDot size={19} color={C.muted} strokeWidth={1.5} />
                ) : row.status === "skipped" ? (
                  <Minus size={20} color={C.muted} strokeWidth={1.5} />
                ) : !isToday ? (
                  <LockKeyhole size={16} color={C.muted} strokeWidth={1.5} />
                ) : (
                  <Text style={[styles.nodeNumber, { color: C.muted }]}>
                    {flowIndex + 1}
                  </Text>
                )}
              </View>
            );
            const content = (
              <>
                <View
                  accessible={false}
                  pointerEvents="none"
                  style={[styles.nodeRail, compactFlow && styles.compactRail]}
                >
                  {flowIndex > 0 ? (
                    <View
                      style={[
                        styles.connectorTop,
                        {
                          backgroundColor:
                            rows[flowIndex - 1].status === "done"
                              ? C.trainingDate
                              : C.lineStrong,
                        },
                      ]}
                    />
                  ) : null}
                  {flowIndex < rows.length - 1 ? (
                    <View
                      style={[
                        styles.connectorBottom,
                        {
                          backgroundColor:
                            row.status === "done" ? C.trainingDate : C.lineStrong,
                        },
                      ]}
                    />
                  ) : null}
                  {compactFlow ? callout : null}
                  {node}
                </View>
                {compactFlow ? null : callout}
                <View style={styles.flowCopy}>
                  <Text
                    style={[
                      styles.drillTitle,
                      { color: primary || row.status === "done" ? C.ink : C.muted },
                    ]}
                  >
                    {name}
                  </Text>
                  <Text style={[styles.metadata, { color: C.muted }]}>{rowTime}</Text>
                </View>
              </>
            );
            const rowStyle = [
              styles.flowRow,
              primary && styles.currentRow,
              primary && compactFlow && styles.stackedCurrentRow,
            ];
            return isToday ? (
              <Pressable
                key={row.key}
                accessibilityRole="button"
                accessibilityLabel={`${name} · ${rowTime} · ${primary ? `${copy.current} · ${actionDescription}` : recorded ? text("Drill details") : `${copy.upcoming} · ${text("Drill details")}`}`}
                accessibilityHint={primary ? actionDescription : text("Drill details")}
                onPress={() => {
                  if (primary) start();
                  else if (base) {
                    haptic("selection");
                    navigation.navigate("Detail", { id: row.id });
                  }
                }}
                style={({ pressed }) => [...rowStyle, { opacity: pressed ? 0.7 : 1 }]}
              >
                {content}
              </Pressable>
            ) : (
              <View key={row.key} style={rowStyle}>
                {content}
              </View>
            );
          })}
          {!rows.length ? (
            <Text style={[styles.metadata, { color: C.muted }]}>
              {day.history.length ? labels.noResults : labels.noHistory}
            </Text>
          ) : null}
        </View>
      ) : null}
      {isToday && checklist.history && day.planned ? (
        <Button kind="secondary" label={copy.trainAgain} onPress={start} />
      ) : null}
      {isToday && canEnrollPositionProgram(data) ? (
        <SettingRow
          label={labels.startProgram}
          onPress={() => update((current) => enrollPositionProgram(current, new Date()))}
        />
      ) : null}
      {progress?.complete ? (
        <SettingRow label={labels.nextProgram} onPress={openProgram} />
      ) : null}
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
        onPress={() => navigation.navigate("TrainingPlanner", { section: "week" })}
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

const trainFontFamily =
  Platform.OS === "ios"
    ? "System"
    : Platform.OS === "android"
      ? "sans-serif"
      : "system-ui";

const styles = StyleSheet.create({
  todayContent: { gap: 12, paddingTop: 8, paddingBottom: 24 },
  focusTitle: {
    fontFamily: trainFontFamily,
    fontWeight: "700",
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  programTitle: {
    fontFamily: trainFontFamily,
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  sectionLabel: {
    fontFamily: trainFontFamily,
    fontWeight: "600",
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    flexShrink: 1,
  },
  sessionDate: {
    fontFamily: trainFontFamily,
    fontWeight: "600",
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  metadata: {
    fontFamily: trainFontFamily,
    fontWeight: "400",
    fontSize: 14,
    lineHeight: 20,
  },
  planWeekGroup: { gap: 0 },
  programHeading: { flexDirection: "row", alignItems: "flex-end" },
  programTitleLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 8,
    rowGap: 2,
  },
  dateLine: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  previewBadge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  previewLabel: {
    fontFamily: trainFontFamily,
    fontWeight: "500",
    fontSize: 11,
    lineHeight: 15,
  },
  programLink: { flex: 1, gap: 4, minHeight: 44, justifyContent: "flex-end" },
  textAction: {
    minHeight: 48,
    maxWidth: 118,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
  },
  returnToday: { borderRadius: 10, paddingHorizontal: 12, justifyContent: "center" },
  actionLabel: {
    fontFamily: trainFontFamily,
    fontWeight: "500",
    fontSize: 13,
    lineHeight: 19,
    flexShrink: 1,
  },
  scheduleSection: { gap: 6 },
  scheduleHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  summary: { gap: 6, padding: 14, borderWidth: 1, borderRadius: 14 },
  progressHeading: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  flowRow: { minHeight: 72, flexDirection: "row", alignItems: "stretch" },
  currentRow: { minHeight: 92 },
  stackedCurrentRow: { minHeight: 116 },
  nodeRail: { width: 64, alignItems: "center", justifyContent: "center" },
  compactRail: { width: 104 },
  flowNode: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  currentNode: { width: 56, height: 56, borderRadius: 28, borderWidth: 0 },
  nodeNumber: {
    fontFamily: trainFontFamily,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "500",
  },
  connectorTop: { position: "absolute", width: 1.5, top: 0, height: "50%" },
  connectorBottom: { position: "absolute", width: 1.5, bottom: 0, height: "50%" },
  flowCopy: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    justifyContent: "center",
    gap: 3,
    marginLeft: 8,
  },
  currentCallout: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    minHeight: 32,
    justifyContent: "center",
    maxWidth: 104,
    zIndex: 2,
  },
  inlineCallout: { alignSelf: "center", marginLeft: 6, marginRight: 8 },
  stackedCallout: { marginBottom: 8 },
  calloutLabel: {
    fontFamily: trainFontFamily,
    fontWeight: "600",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    flexShrink: 1,
  },
  calloutLeftHolder: {
    position: "absolute",
    left: -10,
    top: 0,
    bottom: 0,
    width: 10,
    justifyContent: "center",
  },
  calloutBottomHolder: {
    position: "absolute",
    bottom: -8,
    left: 0,
    right: 0,
    height: 8,
    alignItems: "center",
  },
  drillTitle: {
    fontFamily: trainFontFamily,
    fontWeight: "700",
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.2,
  },
});
