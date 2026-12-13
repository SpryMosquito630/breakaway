import { Text, View, Pressable, StyleSheet } from "react-native";
import { Check, ChevronRight } from "lucide-react-native";
import { Page, Button, Disclosure, SettingRow } from "../components/ui";
import { TrainingProgramSection } from "../components/TrainingProgramSection";
import { haptic } from "../utils/haptics";
import { useApp } from "../state/AppState";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { trainingChecklistCopy } from "../i18n/trainingChecklist";
import { presentProgram } from "../i18n/presentProgram";
import { presentTrainingPath } from "../i18n/trainingPaths";
import { drillName } from "../i18n/drillNames";
import { programLessonProgress } from "../domain/trainingChecklist";
import {
  programDefinition,
  programProgress,
  programWeekSetup,
} from "../domain/trainingProgram";
import { trainingPlanToday, trainingPaths, pathStage } from "../domain/training";
import { useLocalDay } from "../hooks/useLocalDay";

/** Curriculum is a read-only projection; opening it never enrolls or resets a plan. */
export function TrainingProgram({ navigation }: { navigation: any }) {
  const { data, catalog } = useApp();
  const { C, s } = useTheme();
  const { locale, text } = useLocale();
  const now = useLocalDay();
  const copy = trainingChecklistCopy(locale);
  const program = data.trainingProgram;
  const showProgram = program && !program.paused && !data.planCustomized;
  const definition = presentProgram(programDefinition(program?.id), locale);
  const progress = programProgress(data, now);
  const lessons = programLessonProgress(data, now);
  const path = trainingPaths.find((item) => item.id === data.trainingPreferences?.pathId);
  const stage = pathStage(data, now);
  const drillList = (ids: readonly string[]) =>
    ids
      .flatMap((id) => {
        const drill = catalog.find((item) => item.id === id);
        return drill ? [drillName(drill, locale)] : [];
      })
      .join(" · ");
  return (
    <Page contentStyle={{ gap: 24, paddingTop: 8 }}>
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" style={s.h1}>
          {showProgram
            ? definition.name
            : path && !data.planCustomized
              ? presentTrainingPath(path, locale).name
              : copy.plan}
        </Text>
        <Text style={s.body}>
          {showProgram
            ? definition.description
            : path && !data.planCustomized
              ? presentTrainingPath(path, locale).body
              : copy.personalized}
        </Text>
        {program ? (
          <Text style={s.small}>
            {program.paused
              ? copy.paused
              : data.planCustomized
                ? copy.custom
                : copy.lessonsDone(
                    lessons.filter((item) => item.status === "done").length,
                  )}
          </Text>
        ) : path && !data.planCustomized ? (
          <Text style={s.small}>{copy.stage(stage + 1, path.stages.length)}</Text>
        ) : null}
        {showProgram && progress?.readyForRetest ? (
          <Text style={s.body}>{progress.complete ? copy.complete : copy.retest}</Text>
        ) : null}
      </View>
      {showProgram ? (
        <>
          {definition.weeks.map((week, weekIndex) => (
            <View key={week.title} style={{ gap: 8 }}>
              <Text accessibilityRole="header" style={s.h2}>
                {copy.week(weekIndex + 1)} · {week.title}
              </Text>
              <Text style={s.small}>{week.goal}</Text>
              <Text style={s.small}>
                {drillList(
                  programWeekSetup(data, catalog, weekIndex, now).map((slot) => slot.id),
                )}
              </Text>
              {lessons
                .filter((item) => item.week === weekIndex)
                .map((lesson) => (
                  <Pressable
                    key={lesson.index}
                    disabled={lesson.status !== "current"}
                    accessibilityRole={lesson.status === "current" ? "button" : undefined}
                    accessibilityHint={
                      lesson.status === "current" ? copy.returnHint : undefined
                    }
                    onPress={() => {
                      haptic("selection");
                      navigation.popTo("Main", {
                        screen: "Today",
                        params: { pane: "Plan" },
                      });
                    }}
                    style={({ pressed }) => [
                      styles.lesson,
                      { borderColor: C.line, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    {lesson.status === "done" ? (
                      <Check size={20} color={C.green} />
                    ) : (
                      <Text style={[s.body, { width: 20, color: C.muted }]}>
                        {lesson.index + 1}
                      </Text>
                    )}
                    <Text style={[s.body, { flex: 1 }]}>
                      {copy.session(lesson.index + 1)}
                    </Text>
                    <Text
                      style={[
                        s.small,
                        { color: lesson.status === "current" ? C.green : C.muted },
                      ]}
                    >
                      {lesson.status === "done"
                        ? copy.done
                        : lesson.status === "current"
                          ? copy.current
                          : copy.upcoming}
                    </Text>
                    {lesson.status === "current" ? (
                      <ChevronRight size={16} color={C.green} />
                    ) : null}
                  </Pressable>
                ))}
            </View>
          ))}
          {!program!.baseline ? (
            <Text style={s.body}>{copy.checkpoint}</Text>
          ) : progress &&
            !progress.complete &&
            (progress.counts[progress.week] ?? 0) >= 2 &&
            progress.week < 3 ? (
            <Text style={s.body}>{copy.wait}</Text>
          ) : null}
          <Text style={s.small}>{copy.rules}</Text>
        </>
      ) : path && !data.planCustomized ? (
        <>
          {path.stages.map((ids, index) => (
            <View key={index} style={[styles.pathStage, { borderColor: C.line }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Text accessibilityRole="header" style={[s.h2, { flex: 1 }]}>
                  {copy.stage(index + 1, path.stages.length)}
                </Text>
                <Text style={s.small}>
                  {index < stage
                    ? copy.done
                    : index === stage
                      ? copy.current
                      : copy.upcoming}
                </Text>
              </View>
              <Text style={s.body}>{drillList(ids)}</Text>
            </View>
          ))}
          <Text style={s.small}>{copy.pathRules}</Text>
        </>
      ) : (
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={s.h2}>
            {data.active ? copy.currentSession : copy.today}
          </Text>
          <Text style={s.body}>
            {drillList(data.active?.ids ?? trainingPlanToday(data, catalog, now))}
          </Text>
        </View>
      )}
      <Button
        kind="secondary"
        label={text("Back to Train")}
        onPress={() => navigation.goBack()}
      />
      <SettingRow
        label={copy.schedule}
        onPress={() => navigation.navigate("TrainingPlanner", { section: "week" })}
      />
      <Disclosure label={copy.manage}>
        <TrainingProgramSection />
      </Disclosure>
    </Page>
  );
}

const styles = StyleSheet.create({
  lesson: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 12,
  },
  pathStage: { gap: 8, borderBottomWidth: 1, paddingBottom: 20 },
});
