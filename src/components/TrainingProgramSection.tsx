import { useLocale } from "../i18n/LocaleProvider";
import { presentProgram } from "../i18n/presentProgram";
import { programText } from "../i18n/programText";
import { presentDrill } from "../i18n/presentDrill";
import { weekdayLabel } from "../i18n/domainLabels";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useBenchmarkClock } from "../hooks/useBenchmarkClock";
import { canSaveBenchmark } from "../domain/benchmark";
import { time } from "../domain/model";
import { Text, TextInput, View } from "react-native";
import { useApp } from "../state/AppState";
import { AppAlert as Alert } from "../utils/alerts";
import { Button, Chip, Disclosure, Note, useTheme } from "./ui";
import {
  checkpointInstructions,
  discardPausedTrainingProgram,
  programProgress,
  programMatchesPosition,
  programSchedule,
  programDefinition,
  programWeekSetup,
  trainingPrograms,
  type ProgramId,
  saveProgramCheckpoint,
  startTrainingProgram,
} from "../domain/trainingProgram";

export function TrainingProgramSection() {
  const { data, update, catalog } = useApp();
  const { s } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof programText>[0]) => programText(key, locale);
  const [selection, setSelection] = useState<ProgramId>("midfielder-4-week");
  const definition = presentProgram(
    programDefinition(data.trainingProgram?.id ?? selection),
    locale,
  );
  const weeks = definition.weeks;
  const progress = programProgress(data);
  const program = data.trainingProgram;
  const week = weeks[progress?.week ?? 0];
  const canRecord =
    program && (!program.baseline || (progress?.readyForRetest && !program.retest));
  if (program?.paused)
    return (
      <View style={{ gap: 12 }}>
        <Text style={s.h2}>
          {definition.name} · {locale === "es" ? "En pausa" : "Paused"}
        </Text>
        <Note>
          {locale === "es"
            ? "Tu plan usa tu nueva posición. Este programa y sus pruebas siguen guardados. Vuelve a su posición para reanudarlo."
            : "Your plan uses your new position. This program and its checkpoints are saved. Switch back to its position to resume."}
        </Note>
        {program.baseline ? (
          <Text style={s.small}>
            {copy("Starting check:")} {program.baseline.count} {copy("touches")}
            {program.retest ? ` · ${copy("retest:")} ${program.retest.count}` : ""}
          </Text>
        ) : null}
        {programMatchesPosition(program.id, data.profile) ? (
          <Button
            kind="secondary"
            disabled={!!data.active}
            label={copy("Resume program drills")}
            onPress={() =>
              update((st) => startTrainingProgram(st, new Date(), program.id))
            }
          />
        ) : null}
        <Button
          kind="secondary"
          disabled={!!data.active}
          label={locale === "es" ? "Elegir otro programa" : "Choose another program"}
          onPress={() =>
            Alert.alert(
              locale === "es" ? "¿Elegir otro programa?" : "Choose another program?",
              locale === "es"
                ? "Se eliminarán este programa guardado y sus pruebas. El historial de sesiones completadas se conserva."
                : "This saved program and its checkpoints will be removed. Completed practice history stays saved.",
              [
                { text: copy("Cancel"), style: "cancel" },
                {
                  text: locale === "es" ? "Elegir otro" : "Choose another",
                  onPress: () =>
                    update((st) => discardPausedTrainingProgram(st, program)),
                },
              ],
            )
          }
        />
      </View>
    );
  return (
    <View style={{ gap: 12 }}>
      <Text style={s.h2}>
        {program
          ? `${definition.name} · ${copy("week")} ${(progress?.week ?? 0) + 1}/4`
          : copy("Four-week programs")}
      </Text>
      <Text style={s.body}>
        {program
          ? week.goal
          : `${definition.description} ${copy("Two sessions each week, using your usual days and time.")}`}
      </Text>
      {!program ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {trainingPrograms.map((item) => (
            <Chip
              key={item.id}
              label={presentProgram(item, locale).name}
              selected={selection === item.id}
              onPress={() => setSelection(item.id)}
            />
          ))}
        </View>
      ) : null}
      {program ? (
        <>
          <Text style={s.small}>
            {progress?.complete
              ? copy("Program complete")
              : `${Math.min(2, progress?.counts[progress.week] ?? 0)}/2 ${copy("sessions this week")} · ${week.title}`}
          </Text>
          {data.planCustomized ? (
            <Note>
              {copy(
                "Your manual plan takes priority. Program progress is paused until you choose a generated plan.",
              )}
            </Note>
          ) : null}
          {!data.active && data.planCustomized ? (
            <Button
              kind="secondary"
              label={copy("Resume program drills")}
              onPress={() => update((st) => ({ ...st, planCustomized: false }))}
            />
          ) : null}
          {canRecord ? (
            <Disclosure
              label={
                program.baseline
                  ? copy("Record your retest")
                  : copy("Record your starting checkpoint")
              }
            >
              <ProgramCheckpointForm />
            </Disclosure>
          ) : null}
          {program.baseline ? (
            <Text style={s.small}>
              {copy("Starting check:")} {program.baseline.count} {copy("touches")}
              {program.retest
                ? ` · ${copy("retest:")} ${program.retest.count} (${program.retest.count - program.baseline.count >= 0 ? "+" : ""}${program.retest.count - program.baseline.count})`
                : ` · ${copy("repeat after week four")}`}
              {copy(". Self-counted, separate from your skill ratings.")}
            </Text>
          ) : null}
        </>
      ) : null}
      <Disclosure label={copy("Program weeks & setup")}>
        <View style={{ gap: 16 }}>
          <Text style={s.small}>
            {copy("Keep your usual")} {data.profile.minutes}
            {copy(
              "-minute session, including the existing two-minute warm-up. Each drill uses its displayed work/rest rounds; resting counts within the block. No added time for later weeks.",
            )}
          </Text>
          <Text style={s.body}>
            {copy("Training days:")}{" "}
            {programSchedule(data)
              .map((day) => weekdayLabel(day, locale))
              .join(" · ") ||
              copy("none available; edit your schedule or match days in Weekly planner")}
            {copy(
              ". Complete two sessions on different days per stage and leave a rest day between where possible. With fewer available days, take longer. A new stage unlocks only after its preceding calendar week and both sessions, plus the starting checkpoint. Missed sessions need no catch-up.",
            )}
          </Text>
          <Text style={s.small}>
            {copy(
              "On rest days, match days or low-energy days, extra practice is optional and does not count toward the program. Match/low-energy practice stays capped at 10 minutes. Stop if you feel pain or unwell; younger players should use an adult-approved clear area.",
            )}
          </Text>
          {weeks.map((w, i) => (
            <View key={w.title} style={{ gap: 6 }}>
              <Text style={s.h3}>
                {copy("Week")} {i + 1} · {w.title}
              </Text>
              <Text style={s.body}>{w.goal}</Text>
              <Text style={s.small}>
                {programWeekSetup(
                  {
                    ...data,
                    trainingProgram: program ?? {
                      id: selection,
                      startedAt: new Date().toISOString(),
                    },
                  },
                  catalog,
                  i,
                )
                  .map(({ id }) => {
                    const drill = catalog.find((d) => d.id === id);
                    return drill ? presentDrill(drill, locale).name : id;
                  })
                  .join(" · ")}
              </Text>
              <Text style={s.small}>{w.rule}</Text>
            </View>
          ))}
          <Text style={s.small}>
            {copy(
              "Drills adapt to today’s equipment and space. Solo receiving and passing alternatives practice the component movement; they do not simulate an incoming pass, partner or match.",
            )}
          </Text>
          {program && !data.active ? (
            <Button
              kind="secondary"
              label={copy("Restart program")}
              onPress={() =>
                Alert.alert(
                  copy("Restart program?"),
                  copy(
                    "A fresh starting check and program counter replace this attempt. Practice history remains saved.",
                  ),
                  [
                    { text: copy("Cancel"), style: "cancel" },
                    {
                      text: copy("Restart"),
                      onPress: () =>
                        update((st) =>
                          startTrainingProgram(st, new Date(), program.id, true),
                        ),
                    },
                  ],
                )
              }
            />
          ) : null}
        </View>
      </Disclosure>
      <Button
        kind="secondary"
        disabled={!!data.active}
        label={
          program
            ? copy("Use ordinary sessions")
            : locale === "es"
              ? `Empezar programa: ${definition.name}`
              : `Start ${definition.name.toLowerCase()} program`
        }
        onPress={() =>
          update((st) =>
            st.active
              ? st
              : program
                ? { ...st, trainingProgram: undefined, positionProgramSetupHandled: true }
                : startTrainingProgram(st, new Date(), selection),
          )
        }
      />
    </View>
  );
}

function ProgramCheckpointForm() {
  const { data, update } = useApp();
  const { s, C } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof programText>[0]) => programText(key, locale);
  const { run, start, cancel } = useBenchmarkClock();
  const [count, setCount] = useState("");
  const saved = useRef(false);
  const live = run.phase === "countdown" || run.phase === "running";
  useFocusEffect(useCallback(() => () => cancel(), [cancel]));
  const begin = () => {
    setCount("");
    saved.current = false;
    start();
  };
  return (
    <View style={{ gap: 12 }}>
      <Text style={s.body}>{copy(checkpointInstructions)}</Text>
      <Text style={s.small}>
        {copy(
          "The app gives a 3–2–1 countdown, then 30 seconds. Count your own controlled touches; sound and vibration accompany the visible timer. Closing this section or leaving the screen cancels the check.",
        )}
      </Text>
      {live ? (
        <>
          <Text accessibilityLiveRegion="polite" style={s.h3}>
            {run.phase === "countdown"
              ? copy("Get ready")
              : copy("Count controlled touches")}
          </Text>
          <Text
            accessibilityLabel={
              run.phase === "countdown"
                ? `${copy("Starting in")} ${Math.ceil(run.remaining)}`
                : `${Math.ceil(run.remaining)} ${copy("seconds left")}`
            }
            style={[s.stat, { color: C.ink }]}
          >
            {run.phase === "countdown" ? Math.ceil(run.remaining) : time(run.remaining)}
          </Text>
          <Button kind="secondary" label={copy("Cancel checkpoint")} onPress={cancel} />
        </>
      ) : run.phase === "entry" ? (
        <>
          <Text style={s.h3}>{copy("30 seconds complete")}</Text>
          <TextInput
            accessibilityLabel={copy("Controlled touches in 30 seconds")}
            placeholder={copy("Touch count · 0–999")}
            placeholderTextColor={C.muted}
            keyboardType="number-pad"
            value={count}
            onChangeText={setCount}
            maxLength={3}
            style={[
              s.body,
              {
                color: C.ink,
                minHeight: 48,
                borderWidth: 1,
                borderColor: C.lineStrong,
                borderRadius: 12,
                padding: 12,
              },
            ]}
          />
          <Button
            kind="secondary"
            disabled={!!data.active || !canSaveBenchmark(run, count)}
            label={copy("Save checkpoint")}
            onPress={() => {
              if (saved.current || !canSaveBenchmark(run, count)) return;
              saved.current = true;
              update((st) => saveProgramCheckpoint(st, Number(count)));
            }}
          />
          <Button
            kind="secondary"
            feedback={false}
            label={copy("Try checkpoint again")}
            onPress={begin}
          />
        </>
      ) : (
        <>
          {run.phase === "cancelled" ? (
            <Text accessibilityLiveRegion="polite" style={s.small}>
              {copy("Check cancelled. Start again when ready; nothing was saved.")}
            </Text>
          ) : null}
          <Button
            kind="secondary"
            feedback={false}
            disabled={!!data.active}
            label={copy("Start 30-second checkpoint")}
            onPress={begin}
          />
        </>
      )}
    </View>
  );
}
