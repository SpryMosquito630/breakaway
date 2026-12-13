import { presentDrill } from "../i18n/presentDrill";
import { gearLabel, spaceLabel } from "../i18n/domainLabels";
import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ShotTechnique } from "../domain/shotTechnique";
import { techniquePracticeOptions } from "../replays/practiceOptions";
import {
  addCoachDrillToPlan,
  undoCoachPlanAction,
  type CoachPlanUndo,
} from "../coachAi/planAction";
import { trainingPlanToday } from "../domain/training";
import { useApp } from "../state/AppState";
import { Button, useTheme } from "./ui";
export function ShotPracticeOptions({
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
  const { data, catalog, update } = useApp();
  const [area, setArea] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ id: string; value: CoachPlanUndo } | null>(null);
  const [notice, setNotice] = useState("");
  const options = techniquePracticeOptions(review, duration, data, catalog);
  if (!options.length) return null;
  const selected = options.find((option) => option.id === area);
  const planned = new Set(trainingPlanToday(data, catalog));
  function add(id: string) {
    let result: ReturnType<typeof addCoachDrillToPlan> | undefined;
    update((current) => {
      result = addCoachDrillToPlan(current, catalog, id);
      return result.data;
    });
    if (!result) setNotice("Your plan is unavailable. Retry after data recovery.");
    else if (result.status === "blocked") setNotice(result.reason);
    else if (result.status === "added") {
      setUndo({ id, value: result.undo });
      setNotice("Added to your plan. You can undo this change below.");
    } else setNotice("This drill is already in your plan.");
  }
  function undoAddition() {
    if (!undo) return;
    let restored = false;
    update((current) => {
      const next = undoCoachPlanAction(current, undo.value);
      restored = next !== null;
      return next ?? current;
    });
    setUndo(null);
    setNotice(
      restored
        ? "Addition undone."
        : "Your plan changed. Review it in My plan; the newer changes were kept.",
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.sectionLabel}>
        {copy("Choose a practice option")}
      </Text>
      <Text style={s.small}>
        {copy(
          "Choose a review area to see curated ball-work drills that fit your space and equipment. These are general practice options, not a prescribed shot correction.",
        )}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected: area === option.id }}
            onPress={() => {
              setArea(option.id);
              setNotice("");
            }}
            style={({ pressed }) => ({
              minHeight: 48,
              paddingHorizontal: 12,
              justifyContent: "center",
              borderWidth: 1,
              borderColor: area === option.id ? C.green : C.lineStrong,
              borderRadius: 24,
              backgroundColor: area === option.id ? C.soft : "transparent",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={[s.small, { color: area === option.id ? C.green : C.ink }]}>
              {statusCopy(option.label)}
            </Text>
          </Pressable>
        ))}
      </View>
      {selected ? (
        <View style={{ gap: 12 }}>
          <Text style={s.body}>{selected.reason}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={format(
              "View {0} evidence at {1} seconds",
              statusCopy(selected.label),
              selected.time.toFixed(2),
            )}
            onPress={() => onSeek(selected.time)}
            style={{ minHeight: 48, justifyContent: "center" }}
          >
            <Text style={[s.small, { color: C.green }]}>
              {copy("View review moment ·")} {selected.time.toFixed(2)} s
            </Text>
          </Pressable>
          {!selected.drills.length ? (
            <Text style={s.body}>
              {copy(
                "No linked drills fit your current space and equipment. You can review those preferences in My plan.",
              )}
            </Text>
          ) : null}
          {selected.drills.map((drill) => (
            <View
              key={drill.id}
              style={{
                gap: 8,
                borderBottomWidth: 1,
                borderBottomColor: C.line,
                paddingBottom: 16,
              }}
            >
              <Text style={s.h3}>{presentDrill(drill, locale).name}</Text>
              <Text style={s.small}>
                {statusCopy(drill.skill)} · {spaceLabel(drill.space, locale)} ·{" "}
                {drill.gear.length
                  ? drill.gear.map((value) => gearLabel(value, locale)).join(", ")
                  : copy("Ball only")}
              </Text>
              <Text style={s.body}>{presentDrill(drill, locale).cue}</Text>
              <Button
                label={planned.has(drill.id) ? copy("In your plan") : copy("Add to plan")}
                accessibilityLabel={
                  planned.has(drill.id)
                    ? format("{0} is in your plan", presentDrill(drill, locale).name)
                    : format("Add {0} to my plan", presentDrill(drill, locale).name)
                }
                disabled={planned.has(drill.id)}
                kind="secondary"
                onPress={() => add(drill.id)}
              />
            </View>
          ))}
        </View>
      ) : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {statusCopy(notice)}
        </Text>
      ) : null}
      {undo ? (
        <Button
          label={copy("Undo addition")}
          accessibilityLabel={copy("Undo adding the drill to my plan")}
          kind="secondary"
          onPress={undoAddition}
        />
      ) : null}
    </View>
  );
}
