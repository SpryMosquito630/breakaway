import { presentPlaylistIssues } from "../i18n/playlistIssues";
import { presentWeeklyReview, presentTrainingAdaptation } from "../i18n/presentTraining";
import { presentTrainingPath } from "../i18n/trainingPaths";
import { trainingWeekLabels } from "../i18n/trainingWeek";
import { goalLabel, weekdayLabel, gearLabel, spaceLabel } from "../i18n/domainLabels";
import { drillName } from "../i18n/drillNames";
import { template } from "../i18n/templates";
import { type Goal } from "../domain/model";
import { useLocale } from "../i18n/LocaleProvider";
import { moveScheduledSession, scheduleForDate } from "../domain/trainingSchedule";
import { useState } from "react";
import { useLocalDay } from "../hooks/useLocalDay";
import { Text, TextInput, View } from "react-native";
import { AppAlert as Alert } from "../utils/alerts";
import { useApp } from "../state/AppState";
import {
  Button,
  Chip,
  Page,
  Title,
  Note,
  DrillRow,
  Disclosure,
  useTheme,
} from "../components/ui";
import { allowed, days, goals, makeSession, type Drill, time } from "../domain/model";
import { localDateKey } from "../domain/planning";
import {
  deleteCustomDrill,
  pathStage,
  playlistIssues,
  profileForToday,
  sanitizeCustomDrills,
  trainingPaths,
  trainingPlanToday,
  weeklyReview,
  trainingAdaptation,
  reorderDrill,
} from "../domain/training";
import {
  setTodayMinutes,
  todayMinuteChoices,
  sessionMinutesToday,
  sessionTimingPreview,
} from "../domain/sessionTime";
function Choices({
  values,
  selected,
  onSelect,
}: {
  values: readonly string[];
  selected: string[];
  onSelect: (v: string) => void;
}) {
  const { text, locale } = useLocale();
  const label = (value: string) =>
    goals.includes(value as Goal)
      ? goalLabel(value as Goal, locale)
      : days.includes(value)
        ? weekdayLabel(value, locale)
        : value === "Low"
          ? text("Low")
          : value === "Usual"
            ? text("Usual")
            : value === "High"
              ? text("High")
              : ["markers", "wall", "partner"].includes(value)
                ? gearLabel(value, locale)
                : spaceLabel(value, locale);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {values.map((v) => (
        <Chip
          key={v}
          label={label(v)}
          selected={selected.includes(v)}
          onPress={() => onSelect(v)}
        />
      ))}
    </View>
  );
}
export function TrainingPlanner({
  navigation,
  route,
}: {
  navigation: any;
  route?: { params?: { section?: "today" | "week"; customize?: boolean } };
}) {
  const { data, update, catalog } = useApp();
  const { s, C } = useTheme();
  const { text, locale } = useLocale();
  const [moving, setMoving] = useState<string>();
  const labels = trainingWeekLabels(locale);
  const now = useLocalDay();
  const date = localDateKey(now);
  const prefs = data.trainingPreferences ?? {
    weeklyTarget: data.profile.days.length,
    matchDays: [],
  };
  const readiness =
    data.dailyReadiness?.date === date
      ? data.dailyReadiness
      : {
          date,
          energy: "Usual" as const,
          gear: data.profile.gear,
          space: data.profile.space as "Small space" | "Open space",
        };
  const review = presentWeeklyReview(data, locale, now);
  const savePrefs = (next: typeof prefs) =>
    update((st) => ({ ...st, trainingPreferences: next }));
  const setReady = (next: typeof readiness) =>
    update((st) => (st.active ? st : { ...st, dailyReadiness: next }));
  if (route?.params?.section === "today") {
    return (
      <Page
        key="today"
        footer={<Button label={text("Done")} onPress={() => navigation.goBack()} />}
      >
        <Title
          title={labels.adjustToday}
          body={data.active ? undefined : labels.todayOnly}
        />
        <View style={{ gap: 12 }}>
          {data.active ? (
            <Note>
              {text(
                "Your active session keeps its original drills and timing. Check in after finishing it.",
              )}
            </Note>
          ) : (
            <>
              {!route?.params?.customize ? (
                <>
                  <Text style={s.body}>{text("Energy")}</Text>
                  <Choices
                    values={["Low", "Usual", "High"]}
                    selected={[readiness.energy]}
                    onSelect={(energy) =>
                      setReady({
                        ...readiness,
                        energy: energy as typeof readiness.energy,
                      })
                    }
                  />
                </>
              ) : null}
              <Text style={s.body}>{text("Available now · ball always needed")}</Text>
              <Choices
                values={["markers", "wall", "partner"]}
                selected={readiness.gear}
                onSelect={(g) =>
                  setReady({
                    ...readiness,
                    gear: readiness.gear.includes(g)
                      ? readiness.gear.filter((x) => x !== g)
                      : [...readiness.gear, g],
                  })
                }
              />
              <Text style={s.body}>{text("Space today")}</Text>
              <Choices
                values={["Small space", "Open space"]}
                selected={[readiness.space ?? data.profile.space]}
                onSelect={(space) =>
                  setReady({
                    ...readiness,
                    space: space as "Small space" | "Open space",
                  })
                }
              />
              {!route?.params?.customize ? (
                <Text style={s.small}>
                  {presentTrainingAdaptation(data, locale, now)}
                </Text>
              ) : null}
              <Text style={s.body}>
                {text("Time")} · {sessionMinutesToday(data, now)} min
              </Text>
              <Choices
                values={todayMinuteChoices.map((x) => String(x))}
                selected={[String(sessionMinutesToday(data, now))]}
                onSelect={(m) =>
                  update((st) => setTodayMinutes(st, Number(m) as 10 | 15 | 20 | 30))
                }
              />
              <Text style={s.small}>
                {text(
                  "Low energy and match days cap extra ball work at 10 minutes. High energy never adds time automatically. Stop if you feel pain or unwell.",
                )}
              </Text>
            </>
          )}
        </View>
      </Page>
    );
  }
  return (
    <Page key="week">
      <Title title={text("This week")} />
      <Button
        kind="secondary"
        label={labels.adjustToday}
        onPress={() => navigation.push("TrainingPlanner", { section: "today" })}
      />
      <View style={{ gap: 16 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
          const day = days[(d.getDay() + 6) % 7];
          const { match, planned, trainingDay, completed, changed } = scheduleForDate(
            data,
            d,
            now,
          );
          const key = localDateKey(d);
          const moveTarget = moving
            ? moveScheduledSession(data, moving, key, now) !== data
            : false;
          return (
            <View key={i} style={{ gap: 8 }}>
              <Text style={s.h3}>
                {weekdayLabel(day, locale)} ·{" "}
                {d.toLocaleDateString(locale, { month: "short", day: "numeric" })}
              </Text>
              <Text style={s.body}>
                {match
                  ? text("Match · optional 10-minute gentle ball work")
                  : planned
                    ? `${data.profile.minutes} min · ${trainingPlanToday(data, catalog, d)
                        .map((id) =>
                          catalog.find((x) => x.id === id)
                            ? drillName(
                                catalog.find((x) => x.id === id)!,
                                locale,
                              )
                            : undefined,
                        )
                        .join(" · ")}`
                    : text("Rest / your own activity")}
              </Text>
              {changed ? (
                <Text style={s.small}>{text("Changed for this date")}</Text>
              ) : null}
              {!data.active && !completed && trainingDay && !moving ? (
                <Button
                  kind="secondary"
                  label={
                    match
                      ? template(
                          "training.moveTraining",
                          { day: weekdayLabel(day, locale) },
                          locale,
                        )
                      : template(
                          "training.moveSession",
                          { day: weekdayLabel(day, locale) },
                          locale,
                        )
                  }
                  onPress={() => setMoving(key)}
                />
              ) : null}
              {moveTarget ? (
                <Button
                  kind="secondary"
                  label={template(
                    "training.moveHere",
                    { day: weekdayLabel(day, locale) },
                    locale,
                  )}
                  onPress={() => {
                    update((st) => moveScheduledSession(st, moving!, key));
                    setMoving(undefined);
                  }}
                />
              ) : null}
            </View>
          );
        })}
        {moving ? (
          <>
            <Text style={s.small}>
              {text("Choose a rest day in the same week. Matches stay fixed.")}
            </Text>
            <Button
              kind="secondary"
              label={text("Cancel move")}
              onPress={() => setMoving(undefined)}
            />
          </>
        ) : null}
      </View>
      <Disclosure label={labels.settings}>
        <View style={{ gap: 24 }}>
          <View style={{ gap: 12 }}>
            <Text style={s.h2}>{text("Weekly goal")}</Text>
            <Choices
              values={["1", "2", "3", "4", "5", "6", "7"]}
              selected={[String(prefs.weeklyTarget)]}
              onSelect={(v) => savePrefs({ ...prefs, weeklyTarget: Number(v) })}
            />
            <Text style={s.small}>
              {template(
                "training.weeklyGoal",
                { count: review.count, target: review.target },
                locale,
              )}
            </Text>
            <Text style={s.h3}>{text("Match days")}</Text>
            <Choices
              values={days}
              selected={prefs.matchDays}
              onSelect={(d) =>
                savePrefs({
                  ...prefs,
                  matchDays: prefs.matchDays.includes(d)
                    ? prefs.matchDays.filter((x) => x !== d)
                    : [...prefs.matchDays, d],
                })
              }
            />
          </View>
        </View>
      </Disclosure>
      <Disclosure label={labels.review}>
        <View style={{ gap: 12 }}>
          <Text style={s.body}>{review.message}</Text>
          <Text style={s.small}>
            {template(
              "training.reviewMinutes",
              { minutes: Math.floor(review.seconds / 60) },
              locale,
            )}
          </Text>
          {review.minutes < data.profile.minutes ? (
            <Button
              kind="secondary"
              label={template("training.tryMinutes", { minutes: review.minutes }, locale)}
              onPress={() =>
                update((st) => setTodayMinutes(st, review.minutes as 10 | 15 | 20 | 30))
              }
            />
          ) : null}
        </View>
      </Disclosure>
      <Disclosure label={labels.paths}>
        <View style={{ gap: 16 }}>
          <Text style={s.small}>
            {text(
              "Source-informed, illustrative practice plans; not coach reviewed. Your focus and setup still apply. Each stage advances after three completed path sessions.",
            )}
          </Text>
          {trainingPaths.map((path) => {
            const shown = presentTrainingPath(path, locale);
            const selected = prefs.pathId === path.id;
            const stage = selected ? pathStage(data) : 0;
            const unavailable = path.stages[stage].filter((id) => {
              const d = catalog.find((x) => x.id === id);
              return !d || !allowed(d, data.profile);
            });
            return (
              <View
                key={path.id}
                style={{
                  gap: 8,
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderColor: C.line,
                }}
              >
                <Text style={s.h3}>
                  {shown.name}
                  {selected
                    ? template("training.stage", { stage: stage + 1 }, locale)
                    : ""}
                </Text>
                <Text style={s.body}>{shown.body}</Text>
                <Text style={s.small}>
                  {path.stages[stage]
                    .map((id) =>
                      catalog.find((x) => x.id === id)
                        ? drillName(
                            catalog.find((x) => x.id === id)!,
                            locale,
                          )
                        : id,
                    )
                    .join(" · ")}
                </Text>
                {unavailable.length ? (
                  <Text style={s.small}>
                    {template(
                      "training.unavailable",
                      { count: unavailable.length },
                      locale,
                    )}
                  </Text>
                ) : null}
                <Button
                  kind={selected ? "primary" : "secondary"}
                  label={
                    selected ? text("Selected · remove path") : text("Choose this path")
                  }
                  onPress={() =>
                    savePrefs({ ...prefs, pathId: selected ? undefined : path.id })
                  }
                />
              </View>
            );
          })}
          {data.planCustomized ? (
            <Note>
              {text(
                "Your manually edited plan takes priority. To use path drills, choose “Use generated plan” below.",
              )}
            </Note>
          ) : null}
          {data.planCustomized ? (
            <Button
              kind="secondary"
              label={text("Use generated plan")}
              onPress={() => update((st) => ({ ...st, planCustomized: false }))}
            />
          ) : null}
        </View>
      </Disclosure>
    </Page>
  );
}
export function CustomDrillEditor({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) {
  const { data, update } = useApp();
  const { s, C } = useTheme();
  const { text, locale } = useLocale();
  const existing = data.customDrills?.find((d) => d.id === route.params?.id);
  const [name, setName] = useState(existing?.name ?? "");
  const [cue, setCue] = useState(existing?.cue ?? "");
  const [steps, setSteps] = useState(existing?.steps.join("\n") ?? "");
  const [tip, setTip] = useState(existing?.tip ?? "");
  const [skill, setSkill] = useState(existing?.skill ?? "");
  const [gear, setGear] = useState(existing?.gear ?? []);
  const [space, setSpace] = useState(existing?.space ?? "");
  const [error, setError] = useState("");
  const field = (
    label: string,
    value: string,
    onChangeText: (v: string) => void,
    maxLength: number,
    multiline = false,
  ) => (
    <View style={{ gap: 6 }}>
      <Text style={s.h3}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        maxLength={maxLength}
        multiline={multiline}
        style={[
          s.body,
          {
            borderWidth: 1,
            borderColor: C.lineStrong,
            borderRadius: 10,
            minHeight: 48,
            padding: 12,
            textAlignVertical: "top",
            color: C.ink,
          },
        ]}
      />
    </View>
  );
  const save = () => {
    const draft = {
      id:
        existing?.id ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      cue,
      steps: steps.split("\n"),
      tip,
      skill,
      gear,
      space,
      level: existing?.level ?? "New to training",
      version: (existing?.version ?? 0) + 1,
    };
    const valid = sanitizeCustomDrills([draft])[0];
    if (!valid) {
      setError(text("Add a name, cue, at least one step, focus and space."));
      return;
    }
    if (!existing && (data.customDrills?.length ?? 0) >= 40) {
      setError(text("You can save up to 40 custom drills."));
      return;
    }
    update((st) => ({
      ...st,
      customDrills: [...(st.customDrills ?? []).filter((d) => d.id !== draft.id), valid],
    }));
    navigation.goBack();
  };
  return (
    <Page footer={<Button label={text("Save drill")} onPress={save} />}>
      <Title
        title={existing ? text("Edit your drill") : text("Create your drill")}
        body={text(
          "Write instructions for practice you know. Your content stays on this device.",
        )}
      />
      {field(text("Name"), name, setName, 80)}
      {field(text("Coaching cue"), cue, setCue, 180)}
      {field(text("Steps · one per line, up to 8"), steps, setSteps, 2400, true)}
      {field(text("Reminder / tip"), tip, setTip, 240, true)}
      <Text style={s.h3}>{text("Focus")}</Text>
      <Choices values={goals} selected={[skill]} onSelect={setSkill} />
      <Text style={s.h3}>{text("Space")}</Text>
      <Choices
        values={["Small space", "Open space"]}
        selected={[space]}
        onSelect={setSpace}
      />
      <Text style={s.h3}>{text("Equipment · ball always needed")}</Text>
      <Choices
        values={["markers", "wall", "partner"]}
        selected={gear}
        onSelect={(g) =>
          setGear(gear.includes(g) ? gear.filter((x) => x !== g) : [...gear, g])
        }
      />
      {existing ? (
        <Note>
          {text(
            "Edits apply to future sessions. An active session keeps its saved instructions.",
          )}
        </Note>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {error}
        </Text>
      ) : null}
      {existing ? (
        <Button
          kind="danger"
          label={text("Delete drill")}
          onPress={() => {
            const blocked =
              data.active?.ids.includes(existing.id) ||
              data.plan.includes(existing.id) ||
              data.playlists?.some((p) => p.ids.includes(existing.id));
            if (blocked) {
              Alert.alert(
                text("Drill in use"),
                text(
                  "Finish its active session and remove it from your plan and playlists before deleting.",
                ),
              );
              return;
            }
            Alert.alert(text("Delete this drill?"), text("History stays saved."), [
              { text: text("Cancel"), style: "cancel" },
              {
                text: text("Delete"),
                style: "destructive",
                onPress: () => {
                  update((st) => deleteCustomDrill(st, existing.id));
                  navigation.popToTop();
                },
              },
            ]);
          }}
        />
      ) : null}
    </Page>
  );
}
export function Playlists({ navigation }: { navigation: any }) {
  const { data, update, catalog } = useApp();
  const { s, C } = useTheme();
  const { text, locale } = useLocale();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | undefined>();
  const [error, setError] = useState("");
  const toggle = (id: string) => {
    setError("");
    setSelected(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : selected.length < 8
          ? [...selected, id]
          : selected,
    );
  };
  const issues = presentPlaylistIssues(selected, catalog, data.profile, locale);
  const save = () => {
    if (!name.trim()) {
      setError(text("Give your playlist a name."));
      return;
    }
    if (issues.length) {
      setError(issues.join("\n"));
      return;
    }
    if (!editing && (data.playlists?.length ?? 0) >= 20) {
      setError(text("You can save up to 20 playlists."));
      return;
    }
    const id = editing ?? `playlist-${Date.now()}`;
    update((st) => ({
      ...st,
      playlists: [
        ...(st.playlists ?? []).filter((p) => p.id !== id),
        { id, name: name.trim(), ids: selected },
      ],
    }));
    setName("");
    setSelected([]);
    setEditing(undefined);
    setError("");
  };
  return (
    <Page>
      <Title
        title={text("Playlists")}
        body={text(
          "Save drill combinations to reuse. Equipment and space are checked each time.",
        )}
      />
      {(data.playlists ?? []).map((p) => (
        <View key={p.id} style={{ gap: 8, paddingVertical: 12 }}>
          <Text style={s.h2}>{p.name}</Text>
          <Text style={s.small}>
            {p.ids
              .map((id) =>
                catalog.find((d) => d.id === id)
                  ? drillName(
                      catalog.find((d) => d.id === id)!,
                      locale,
                    )
                  : undefined,
              )
              .join(" · ")}
          </Text>
          <Button
            label={text("Use as my plan")}
            kind="secondary"
            onPress={() => {
              const errors = presentPlaylistIssues(p.ids, catalog, data.profile, locale);
              if (errors.length) {
                Alert.alert(text("Setup needed"), errors.join("\n"));
                return;
              }
              update((st) => ({ ...st, plan: [...p.ids], planCustomized: true }));
              navigation.goBack();
            }}
          />
          <Button
            label={text("Practice playlist")}
            onPress={() => {
              if (data.active) {
                Alert.alert(
                  text("Session in progress"),
                  text("Resume or finish your active session first."),
                );
                return;
              }
              const errors = presentPlaylistIssues(
                p.ids,
                catalog,
                profileForToday(data),
                locale,
              );
              if (errors.length) {
                Alert.alert(text("Setup needed"), errors.join("\n"));
                return;
              }
              update((st) => ({
                ...st,
                active: makeSession(p.ids, sessionMinutesToday(st), Date.now(), catalog),
              }));
              navigation.navigate("Practice");
            }}
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button
                kind="secondary"
                label={text("Edit")}
                onPress={() => {
                  setEditing(p.id);
                  setName(p.name);
                  setSelected(p.ids);
                  setError("");
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                kind="danger"
                label={text("Delete")}
                onPress={() =>
                  Alert.alert(text("Delete playlist?"), p.name, [
                    { text: text("Cancel"), style: "cancel" },
                    {
                      text: text("Delete"),
                      style: "destructive",
                      onPress: () =>
                        update((st) => ({
                          ...st,
                          playlists: st.playlists?.filter((x) => x.id !== p.id),
                        })),
                    },
                  ])
                }
              />
            </View>
          </View>
        </View>
      ))}
      <Text style={s.h2}>{editing ? text("Edit playlist") : text("New playlist")}</Text>
      <TextInput
        accessibilityLabel={text("Playlist name")}
        placeholder={text("Playlist name")}
        placeholderTextColor={C.muted}
        value={name}
        onChangeText={setName}
        maxLength={80}
        style={[
          s.body,
          {
            minHeight: 48,
            borderWidth: 1,
            borderColor: C.lineStrong,
            borderRadius: 10,
            padding: 12,
            color: C.ink,
          },
        ]}
      />
      <Text style={s.small}>
        {template("playlist.selected", { count: selected.length }, locale)}
      </Text>
      {selected.length ? (
        <View style={{ gap: 12 }}>
          {selected.map((id, index) => (
            <View key={id} style={{ gap: 6 }}>
              <Text style={s.body}>
                {index + 1}.{" "}
                {catalog.find((drill) => drill.id === id)
                  ? drillName(
                      catalog.find((drill) => drill.id === id)!,
                      locale,
                    )
                  : undefined}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {index > 0 ? (
                  <Chip
                    selected={false}
                    label={text("Earlier")}
                    onPress={() => setSelected(reorderDrill(selected, index, -1))}
                  />
                ) : null}
                {index < selected.length - 1 ? (
                  <Chip
                    selected={false}
                    label={text("Later")}
                    onPress={() => setSelected(reorderDrill(selected, index, 1))}
                  />
                ) : null}
                <Chip
                  selected={false}
                  label={text("Remove")}
                  onPress={() => toggle(id)}
                />
              </View>
            </View>
          ))}
          {(() => {
            const preview = sessionTimingPreview(
              selected,
              sessionMinutesToday(data),
              catalog,
            );
            return (
              <Text style={s.small}>
                {template(
                  "playlist.timing",
                  {
                    total: time(preview.total),
                    warmup: time(preview.warmup),
                    work: time(preview.work),
                    rest: time(preview.rest),
                    own: preview.unstructured
                      ? template(
                          "playlist.ownPacing",
                          { time: time(preview.unstructured) },
                          locale,
                        )
                      : "",
                    duration: time(preview.duration),
                  },
                  locale,
                )}
              </Text>
            );
          })()}
        </View>
      ) : null}
      <Disclosure label={text("Choose drills")}>
        <View>
          {catalog.map((d) => (
            <DrillRow
              key={d.id}
              drill={d}
              action={
                selected.includes(d.id)
                  ? template(
                      "playlist.selectedIndex",
                      { index: selected.indexOf(d.id) + 1 },
                      locale,
                    )
                  : text("Add")
              }
              onPress={() => toggle(d.id)}
              trailing={
                <Chip
                  label={
                    selected.includes(d.id)
                      ? `${selected.indexOf(d.id) + 1} · ${text("Remove")}`
                      : text("Add")
                  }
                  selected={selected.includes(d.id)}
                  onPress={() => toggle(d.id)}
                />
              }
            />
          ))}
        </View>
      </Disclosure>
      {error ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {error}
        </Text>
      ) : null}
      <Button label={text("Save playlist")} onPress={save} />
      {editing ? (
        <Button
          kind="secondary"
          label={text("Cancel editing")}
          onPress={() => {
            setEditing(undefined);
            setSelected([]);
            setName("");
            setError("");
          }}
        />
      ) : null}
    </Page>
  );
}
