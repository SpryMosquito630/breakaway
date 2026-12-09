import { presentAssignmentIssues } from "../i18n/assignmentIssues";
import { presentAssessmentProtocol } from "../i18n/progressCopy";
import { formatNumber } from "../i18n/catalog";
import { presentLocalNotice } from "../i18n/localNotices";
import { countLabel, template } from "../i18n/templates";
import { drillName as presentDrillName } from "../i18n/drillNames";
import { useLocale } from "../i18n/LocaleProvider";
import { useState } from "react";
import { Switch, Text, TextInput, View } from "react-native";
import { Button, Chip, Disclosure, Page, useTheme } from "../components/ui";
import { useApp } from "../state/AppState";
import { AppAlert } from "../utils/alerts";
import { readExchangeFile } from "../exchange/readFile";
import { exportExchangeFile } from "../exchange/exportFile";
import {
  applySessionAssignment,
  assignmentIssues,
  createProgressShare,
  readProgressShare,
  readSessionAssignment,
  sharedTestLabel,
  undoSessionAssignment,
  type AssignmentUndo,
  type ProgressShare,
  type SessionAssignment,
} from "../exchange/domain";

export function CoachExchange() {
  const { data, catalog, update, error: storeError } = useApp();
  const { s, C } = useTheme();
  const { text, locale } = useLocale();
  const [mode, setMode] = useState<"player" | "review">("player");
  const [scope, setScope] = useState({ sessions: false, tests: false, plan: false });
  const [label, setLabel] = useState(() => text("Player"));
  const [snapshot, setSnapshot] = useState<ProgressShare | null>(null);
  const [assignment, setAssignment] = useState<SessionAssignment | null>(null);
  const [undo, setUndo] = useState<AssignmentUndo | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [minutes, setMinutes] = useState<10 | 15 | 20 | 30>(15);
  const [from, setFrom] = useState(() => text("Coach"));
  const [title, setTitle] = useState(() => text("Practice session"));
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function work(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : text("Could not complete this exchange."),
      );
    } finally {
      setBusy(false);
    }
  }
  const drillName = (id: string) => {
    const drill = catalog.find((d) => d.id === id);
    return drill ? presentDrillName(drill, locale) : text("Unavailable drill");
  };
  function apply() {
    if (!assignment) return;
    AppAlert.alert(
      text("Use this session?"),
      text(
        "This replaces your manual plan and pauses any program until you resume it. Your readiness and match-day time limits still apply.",
      ),
      [
        { text: text("Cancel"), style: "cancel" },
        {
          text: text("Use session"),
          onPress: () => {
            try {
              let applied: AssignmentUndo | undefined;
              update((current) => {
                const result = applySessionAssignment(current, assignment, catalog);
                applied = result.undo;
                return result.data;
              });
              if (!applied) throw Error("Your training data is currently unavailable.");
              setUndo(applied);
              setNotice(text("Session added to My plan."));
              setError("");
            } catch (e) {
              setError(
                e instanceof Error ? e.message : text("Could not use this session."),
              );
            }
          },
        },
      ],
    );
  }
  const issues = assignment
    ? presentAssignmentIssues(data, assignment, catalog, locale)
    : [];
  return (
    <Page>
      <View style={s.chips}>
        <Chip
          label={text("Player")}
          selected={mode === "player"}
          onPress={() => {
            setMode("player");
            setError("");
            setNotice("");
          }}
        />
        <Chip
          label={text("Review & plan")}
          selected={mode === "review"}
          onPress={() => {
            setMode("review");
            setError("");
            setNotice("");
          }}
        />
      </View>
      <Text style={s.small}>
        {text(
          "Exchange files with your coach or parent. Shared copies stay with the recipient.",
        )}
      </Text>
      {mode === "player" ? (
        <>
          <Text style={s.h2}>{text("Share progress")}</Text>
          <TextInput
            accessibilityLabel={text("Player label")}
            style={s.input}
            value={label}
            onChangeText={(v) => {
              setLabel(v);
              setSnapshot(null);
            }}
            maxLength={48}
            placeholder={text("Player label")}
            placeholderTextColor={C.muted}
          />
          <View style={s.group}>
            {(
              [
                ["sessions", "Practice history"],
                ["tests", "Self-recorded tests"],
                ["plan", "Today's plan"],
              ] as const
            ).map(([key, name]) => (
              <View
                key={key}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: 16,
                  gap: 12,
                }}
              >
                <Text style={[s.body, { flex: 1 }]}>{text(name)}</Text>
                <Switch
                  accessibilityLabel={`${text("Share progress")}: ${text(name)}`}
                  value={scope[key]}
                  onValueChange={(value) => {
                    setScope({ ...scope, [key]: value });
                    setSnapshot(null);
                  }}
                />
              </View>
            ))}
          </View>
          <Button
            label={text("Preview shared file")}
            kind="secondary"
            disabled={busy || !Object.values(scope).some(Boolean)}
            onPress={() => {
              try {
                setSnapshot(createProgressShare(data, scope, label, catalog));
                setError("");
                setNotice("");
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          />
          {snapshot ? (
            <View style={s.group}>
              <View style={{ padding: 16, gap: 12 }}>
                <Text style={s.h3}>{snapshot.label}</Text>
                <Text style={s.body}>
                  {template(
                    "exchange.summary",
                    {
                      sessions: snapshot.sessions?.length ?? 0,
                      tests: snapshot.tests?.length ?? 0,
                      drills: snapshot.plan
                        ? template(
                            "exchange.drills",
                            { count: snapshot.plan.ids.length },
                            locale,
                          )
                        : "",
                    },
                    locale,
                  )}
                </Text>
                <Disclosure label={text("View exact contents")}>
                  <Text selectable style={s.small}>
                    {JSON.stringify(snapshot, null, 2)}
                  </Text>
                </Disclosure>
                <Button
                  label={text("Export this snapshot")}
                  disabled={busy}
                  onPress={() =>
                    void work(async () => {
                      setNotice(
                        await exportExchangeFile(
                          JSON.stringify(snapshot, null, 2),
                          "progress",
                        ),
                      );
                    })
                  }
                />
              </View>
            </View>
          ) : null}
          <Text style={s.h2}>{text("Session from your coach")}</Text>
          <Button
            label={text("Choose session file")}
            kind="secondary"
            disabled={busy}
            onPress={() =>
              void work(async () => {
                const raw = await readExchangeFile();
                if (raw !== null) {
                  setAssignment(readSessionAssignment(raw));
                  setUndo(null);
                }
              })
            }
          />
          {assignment ? (
            <View style={[s.group, { padding: 16, gap: 12 }]}>
              <Text style={s.h3}>{assignment.title}</Text>
              <Text style={s.small}>
                {template(
                  "exchange.requested",
                  { sender: assignment.from, minutes: assignment.minutes },
                  locale,
                )}
              </Text>
              {assignment.ids.map((id, i) => (
                <Text key={id} style={s.body}>
                  {i + 1}. {drillName(id)}
                </Text>
              ))}
              {assignment.note ? <Text style={s.body}>{assignment.note}</Text> : null}
              <Text style={s.small}>
                {text(
                  "Sender labels are supplied by the file. Confirm who sent it before using the session.",
                )}
              </Text>
              {issues.map((issue, i) => (
                <Text key={i} style={[s.small, { color: C.danger }]}>
                  {issue}
                </Text>
              ))}
              <Button
                label={text("Use this session")}
                disabled={
                  busy || !!storeError || !!data.active || issues.length > 0 || !!undo
                }
                onPress={apply}
              />
            </View>
          ) : null}
          {undo ? (
            <Button
              label={text("Undo session change")}
              kind="secondary"
              disabled={!!storeError}
              onPress={() => {
                let restored = false;
                update((current) => {
                  const result = undoSessionAssignment(current, undo);
                  restored = !!result;
                  return result ?? current;
                });
                setUndo(null);
                setNotice(
                  restored
                    ? text("Previous plan restored.")
                    : text(
                        "Your plan changed since import. Undo is no longer available.",
                      ),
                );
              }}
            />
          ) : null}
        </>
      ) : (
        <>
          <Text style={s.h2}>{text("Review player progress")}</Text>
          <Button
            label={text("Choose progress file")}
            kind="secondary"
            disabled={busy}
            onPress={() =>
              void work(async () => {
                const raw = await readExchangeFile();
                if (raw !== null) setSnapshot(readProgressShare(raw));
              })
            }
          />
          {snapshot ? (
            <View style={[s.group, { padding: 16, gap: 12 }]}>
              <Text style={s.h3}>{snapshot.label}</Text>
              <Text style={s.small}>
                {text("Snapshot:")}
                {new Date(snapshot.createdAt).toLocaleDateString(locale)} · self-recorded
              </Text>
              {snapshot.sessions !== undefined ? (
                <>
                  <Text style={s.h3}>{text("Practice history")}</Text>
                  {snapshot.sessions.length ? (
                    snapshot.sessions.map((h, i) => (
                      <Text key={i} style={s.body}>
                        {new Date(h.date).toLocaleDateString(locale)} ·{" "}
                        {Math.floor(h.seconds / 60)} min · {h.done}/{h.total}{" "}
                        {text("Drills").toLowerCase()}
                      </Text>
                    ))
                  ) : (
                    <Text style={s.small}>{text("No sessions shared.")}</Text>
                  )}
                </>
              ) : null}
              {snapshot.tests !== undefined ? (
                <>
                  <Text style={s.h3}>{text("Tests")}</Text>
                  {snapshot.tests.length ? (
                    snapshot.tests.map((t) => (
                      <Text key={t.id} style={s.body}>
                        {locale === "es"
                          ? `${presentAssessmentProtocol(t.skill, locale).title}: ${formatNumber(t.value, locale)}${presentAssessmentProtocol(t.skill, locale).measure === "seconds" ? " s" : ""}`
                          : sharedTestLabel(t)}{" "}
                        · {new Date(t.date).toLocaleDateString(locale)}
                      </Text>
                    ))
                  ) : (
                    <Text style={s.small}>{text("No tests shared.")}</Text>
                  )}
                </>
              ) : null}
              {snapshot.plan ? (
                <>
                  <Text style={s.h3}>
                    {text("Shared plan")} · {snapshot.plan.minutes} min
                  </Text>
                  {snapshot.plan.ids.map((id) => (
                    <Text key={id} style={s.body}>
                      {drillName(id)}
                    </Text>
                  ))}
                </>
              ) : null}
              <Button
                label={text("Clear shared file")}
                kind="secondary"
                onPress={() => setSnapshot(null)}
              />
            </View>
          ) : null}
          <Text style={s.h2}>{text("Create a session")}</Text>
          <TextInput
            accessibilityLabel={text("Sender label")}
            style={s.input}
            value={from}
            onChangeText={setFrom}
            maxLength={48}
            placeholder={text("Your name")}
            placeholderTextColor={C.muted}
          />
          <TextInput
            accessibilityLabel={text("Session title")}
            style={s.input}
            value={title}
            onChangeText={setTitle}
            maxLength={80}
          />
          <View style={s.chips}>
            {([10, 15, 20, 30] as const).map((n) => (
              <Chip
                key={n}
                label={`${n} min`}
                selected={minutes === n}
                onPress={() => setMinutes(n)}
              />
            ))}
          </View>
          {ids.length ? (
            <View style={[s.group, { padding: 16, gap: 10 }]}>
              {ids.map((id, i) => (
                <View key={id} style={{ gap: 8 }}>
                  <Text style={s.body}>
                    {i + 1}. {drillName(id)}
                  </Text>
                  <View style={s.chips}>
                    {i > 0 ? (
                      <Chip
                        label={text("Move up")}
                        selected={false}
                        onPress={() =>
                          setIds((current) => {
                            if (i === 0) return current;
                            const next = [...current];
                            [next[i - 1], next[i]] = [next[i], next[i - 1]];
                            return next;
                          })
                        }
                      />
                    ) : null}
                    <Chip
                      label={text("Remove")}
                      selected={false}
                      onPress={() => setIds((current) => current.filter((v) => v !== id))}
                    />
                  </View>
                </View>
              ))}
            </View>
          ) : null}
          <Disclosure label={`${text("Choose drills")} (${ids.length}/8)`}>
            <View style={s.chips}>
              {catalog
                .filter((d) => ids.length < 8 && !ids.includes(d.id))
                .map((d) => (
                  <Chip
                    key={d.id}
                    label={presentDrillName(d, locale)}
                    selected={false}
                    onPress={() =>
                      setIds((current) =>
                        current.length < 8 && !current.includes(d.id)
                          ? [...current, d.id]
                          : current,
                      )
                    }
                  />
                ))}
            </View>
          </Disclosure>
          <TextInput
            accessibilityLabel={text("Coaching note")}
            style={[s.input, { minHeight: 80 }]}
            value={note}
            onChangeText={setNote}
            maxLength={500}
            multiline
            placeholder={text("One coaching cue (optional)")}
            placeholderTextColor={C.muted}
          />
          <Button
            label={text("Export session")}
            disabled={busy || !ids.length}
            onPress={() =>
              void work(async () => {
                const value = readSessionAssignment(
                  JSON.stringify({
                    format: "breakaway-session",
                    version: 1,
                    id: `session-${Date.now()}`,
                    createdAt: new Date().toISOString(),
                    from,
                    title,
                    ids,
                    minutes,
                    note,
                  }),
                );
                setNotice(
                  await exportExchangeFile(JSON.stringify(value, null, 2), "session"),
                );
              })
            }
          />
        </>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {presentLocalNotice(error, locale)}
        </Text>
      ) : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {presentLocalNotice(notice, locale)}
        </Text>
      ) : null}
      {storeError ? (
        <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
          {text("Training changes are unavailable while saved data is recovering.")}
        </Text>
      ) : null}
    </Page>
  );
}
