import { presentAssessmentProtocol } from "../i18n/progressCopy";
import { drillName } from "../i18n/drillNames";
import { template } from "../i18n/templates";
import { formatNumber } from "../i18n/catalog";
import { useLocale } from "../i18n/LocaleProvider";
import { useState } from "react";
import { Text, View } from "react-native";
import { adaptivePractice } from "../domain/adaptivePractice";
import {
  addCoachDrillToPlan,
  undoCoachPlanAction,
  type CoachPlanUndo,
} from "../coachAi/planAction";
import { useApp } from "../state/AppState";
import { Button, Disclosure, useTheme } from "./ui";
export function AdaptivePractice({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, catalog, update, error } = useApp();
  const { s } = useTheme();
  const { text, locale } = useLocale();
  const [undo, setUndo] = useState<CoachPlanUndo | null>(null);
  const [notice, setNotice] = useState("");
  const option = adaptivePractice(data, catalog)[0];
  if (!option) return null;
  return (
    <Disclosure label={text("Practice from a recent test")}>
      <Text style={s.h3}>{presentAssessmentProtocol(option.skill, locale).title}</Text>
      <Text style={s.body}>
        {formatNumber(option.value, locale)}
        {option.unit === "seconds" ? " s" : ""}
        {option.previous !== null
          ? ` · ${text("previous")} ${formatNumber(option.previous, locale)}${option.unit === "seconds" ? " s" : ""}`
          : ""}
      </Text>
      <Text style={s.small}>
        {text("Choose a drill to practice. Your session time stays the same.")}
      </Text>
      {option.drills.map((drill) => (
        <View key={drill.id} style={{ gap: 8, paddingVertical: 10 }}>
          <Text style={s.h3}>{drillName(drill, locale)}</Text>
          <Button
            kind="secondary"
            label={`View ${drillName(drill, locale)}`}
            onPress={() => onOpen(drill.id)}
          />
          <Button
            kind="secondary"
            label={
              drill.planned
                ? text("Already in My plan")
                : `Add ${drillName(drill, locale)} to My plan`
            }
            disabled={drill.planned || !!data.active || !!error}
            onPress={() => {
              let result: ReturnType<typeof addCoachDrillToPlan> | undefined;
              update((current) => {
                result = addCoachDrillToPlan(current, catalog, drill.id);
                return result.data;
              });
              if (!result) setNotice(text("Your plan is unavailable."));
              else if (result.status === "added") {
                setUndo(result.undo);
                setNotice(text("Added to My plan."));
              } else
                setNotice(
                  result.status === "blocked"
                    ? result.reason
                    : text("Already in My plan."),
                );
            }}
          />
        </View>
      ))}
      {undo ? (
        <Button
          kind="secondary"
          label={text("Undo addition")}
          onPress={() => {
            let changed = false;
            update((current) => {
              const result = undoCoachPlanAction(current, undo);
              changed = !!result;
              return result ?? current;
            });
            setUndo(null);
            setNotice(
              changed
                ? text("Addition undone.")
                : text("Your newer plan changes were kept."),
            );
          }}
        />
      ) : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={s.small}>
          {notice}
        </Text>
      ) : null}
    </Disclosure>
  );
}
