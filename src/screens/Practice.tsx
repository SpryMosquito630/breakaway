import { presentPracticeSummary } from "../i18n/practiceSummary";
import { sessionAchievementContext } from "../domain/achievementContext";
import { presentPracticeNotice } from "../i18n/practiceNotifications";
import { gearLabel, spaceLabel } from "../i18n/domainLabels";
import { presentDrill, presentDrillTarget } from "../i18n/presentDrill";
import { drillName } from "../i18n/drillNames";
import { template } from "../i18n/templates";
import { useLocale } from "../i18n/LocaleProvider";
import { drillTarget } from "../domain/targets";
import { DrillInstructions } from "../components/DrillInstructions";
import { SessionAchievementActions } from "../components/SessionAchievementActions";
import { haptic } from "../utils/haptics";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Platform,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { AppAlert as Alert } from "../utils/alerts";
import {
  Check,
  Pause,
  Play,
  ArrowRight,
  Footprints,
  CircleCheck,
} from "lucide-react-native";
import { useApp } from "../state/AppState";
import { Active, recap, time } from "../domain/model";
import {
  advancePractice,
  samePracticeBlock,
  practiceResultSummary,
} from "../domain/practiceActions";
import { usePracticeClock } from "../hooks/usePracticeClock";
import {
  Button,
  Chip,
  Disclosure,
  Link,
  Page,
  Steps,
  Title,
  useTheme,
} from "../components/ui";

function usePracticeReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    let preferenceChanged = false;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        preferenceChanged = true;
        setReduced(enabled);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active && !preferenceChanged) setReduced(enabled);
      })
      .catch(() => {});
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

/** Only completion content enters; timers, results, and actions stay immediate. */
function CompletionReveal({
  children,
  reducedMotion,
  recap = false,
}: {
  children: ReactNode;
  reducedMotion: boolean;
  recap?: boolean;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  // Never introduce spatial motion midway through a fade as the preference resolves.
  const spatial = useRef(!reducedMotion).current && !reducedMotion;
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: recap ? 220 : 180,
      easing: Easing.bezier(0.22, 0.61, 0.36, 1),
      useNativeDriver: Platform.OS !== "web",
    });
    const settle = () => {
      animation.stop();
      progress.setValue(1);
    };
    if (AppState.currentState !== "active") settle();
    else animation.start();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") settle();
    });
    return () => {
      subscription.remove();
      animation.stop();
    };
  }, [progress, recap]);
  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: spatial
          ? recap
            ? [
                {
                  scale: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.96, 1],
                  }),
                },
              ]
            : [
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
              ]
          : [],
      }}
    >
      {children}
    </Animated.View>
  );
}

function resolvePracticeDrill(
  active: Active,
  index: number,
  drills: import("../domain/model").Drill[],
) {
  const base = drills.find((d) => d.id === active.ids[index]);
  if (!base) return null;
  const snapshot = active.snapshots?.[base.id];
  const stage: 1 | 2 | 3 =
    snapshot?.difficulty === 2 ? 2 : snapshot?.difficulty === 3 ? 3 : 1;
  const variant = base.variants?.find((v) => v.difficulty === stage);
  return {
    ...base,
    ...variant,
    ...(snapshot?.name ? { name: snapshot.name } : {}),
    ...(snapshot?.cue ? { cue: snapshot.cue } : {}),
    ...(snapshot?.steps ? { steps: snapshot.steps } : {}),
    ...(snapshot?.tip ? { tip: snapshot.tip } : {}),
    target: drillTarget(snapshot?.target ?? variant?.target, active.duration),
    rawTarget: snapshot?.target ?? variant?.target,
    version: snapshot?.version ?? base.version,
    difficulty: stage,
    stage,
  };
}
export function Practice({ navigation }: { navigation: any }) {
  const {
    data,
    update,
    catalog: drills,
    backgroundClockMessage,
    backgroundClockBusy,
    setBackgroundPractice,
  } = useApp();
  const { width, height } = useWindowDimensions();
  const compact = width < 360 || height < 740;
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const reducedMotion = usePracticeReducedMotion();
  const clock = usePracticeClock();
  const a = clock.active;
  useEffect(
    () =>
      navigation.addListener("beforeRemove", () => {
        if (clock.current()) clock.pauseCurrent();
      }),
    [navigation, clock.current, clock.pauseCurrent],
  );
  if (!a)
    return (
      <Page>
        <Title title={text("Session saved")} />
        <Button
          label={text("Back to Train")}
          onPress={() =>
            navigation.popTo("Main", { screen: "Today", params: { pane: "Plan" } })
          }
        />
      </Page>
    );
  const d = resolvePracticeDrill(a, a.index, drills)!;
  const shown = presentDrill(d, locale);
  const target = presentDrillTarget(d, d.rawTarget, a.duration, locale);
  const upcoming = resolvePracticeDrill(a, a.index + 1, drills);
  const finish = (active = a, expected = active) => {
    if (!samePracticeBlock(clock.current(), expected)) return;
    const result = recap(active);
    clock.commit(null);
    update((st) => ({ ...st, history: [...st.history, result] }));
    navigation.replace("Recap", { id: result.id });
  };
  const next = (skip = false, current?: Active) => {
    const live = clock.current();
    if (!samePracticeBlock(live, a)) return;
    const command = advancePractice(live, current ?? a, skip);
    if (!command) return;
    if (command.kind === "finish") finish(command.active, live);
    else clock.commit(command.active);
  };
  const end = () => {
    const paused = clock.pauseCurrent();
    if (!paused) return;
    Alert.alert(text("End session?"), text("Your practiced time will be saved."), [
      {
        text: text("Keep practicing"),
        style: "cancel",
        onPress: () => haptic("selection"),
      },
      {
        text: text("Save and end"),
        onPress: () => {
          haptic("success");
          finish(paused);
        },
      },
    ]);
  };
  const advanceBlock = () => {
    const paused = clock.pauseCurrent();
    if (!paused) return;
    if (paused.remaining <= 0) {
      next(false, paused);
      return;
    }
    Alert.alert(
      text("Finish block early?"),
      text("Time is saved. This block will count as partial."),
      [
        {
          text: text("Keep practicing"),
          style: "cancel",
          onPress: () => haptic("selection"),
        },
        {
          text: text("Finish block"),
          onPress: () => {
            haptic("warning");
            next(false, paused);
          },
        },
      ],
    );
  };
  const swap = () => {
    clock.pauseCurrent();
    navigation.navigate("Replace", { mode: "active", index: a.index });
  };
  const timed = a.warmed && a.phase === "timer";
  const complete = timed && a.remaining <= 0;
  const status = complete
    ? text("Drill complete")
    : !a.running
      ? text("Paused")
      : a.remaining <= 10
        ? text("Final 10 seconds")
        : text("Running");
  const startBlock = () =>
    clock.commit({
      ...a,
      backgroundClock: a.backgroundClock ?? data.backgroundPractice === true,
      achievementContext: sessionAchievementContext(a, data),
      phase: "timer",
      running: true,
      last: Date.now(),
    });
  const skipLink = (
    <Link label={text("Skip drill")} feedback="warning" onPress={() => next(true)} />
  );
  const footer = (
    <View style={{ gap: 12 }}>
      {!a.warmed ? (
        <Button
          size="large"
          label={text("Warm-up done")}
          icon={ArrowRight}
          onPress={() => clock.commit({ ...a, warmed: true })}
        />
      ) : !timed ? (
        <>
          <Button
            size="large"
            label={template("practice.start", { time: time(a.duration) }, locale)}
            disabled={backgroundClockBusy}
            accessibilityLabel={template(
              "practice.startLabel",
              { name: drillName(d, locale), time: time(a.duration) },
              locale,
            )}
            icon={Play}
            onPress={startBlock}
          />
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Link label={text("Replace drill")} feedback="light" onPress={swap} />
            </View>
            <View style={{ flex: 1, alignItems: "flex-end" }}>{skipLink}</View>
          </View>
        </>
      ) : complete ? (
        <Button
          size="large"
          kind="lime"
          label={upcoming ? text("Next drill") : text("Finish session")}
          accessibilityLabel={
            upcoming
              ? template("practice.next", { name: upcoming.name }, locale)
              : text("Finish and save session")
          }
          icon={ArrowRight}
          onPress={() => next()}
        />
      ) : (
        <>
          <Button
            size="large"
            kind={a.running ? "lime" : "primary"}
            label={a.running ? text("Pause") : text("Resume")}
            accessibilityLabel={
              a.running ? text("Pause practice timer") : text("Resume practice timer")
            }
            icon={a.running ? Pause : Play}
            onPress={() =>
              a.running
                ? clock.pauseCurrent()
                : clock.commit({ ...a, running: true, last: Date.now() })
            }
          />
          <View style={{ flexDirection: "row", gap: 12 }}>
            {!a.running ? (
              <View style={{ flex: 1 }}>
                <Link label={text("Replace")} feedback="light" onPress={swap} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>{skipLink}</View>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Link label={text("Finish early")} onPress={advanceBlock} />
            </View>
          </View>
        </>
      )}
    </View>
  );
  const preview = upcoming ? (
    <View style={{ gap: 8, borderTopWidth: 1, borderColor: C.line, paddingTop: 24 }}>
      <Text style={s.small}>
        {template("practice.upNext", { index: a.index + 2, total: a.ids.length }, locale)}
      </Text>
      <Text style={s.h2}>{drillName(upcoming, locale)}</Text>
      <Text style={s.small}>
        {template("practice.stage", { stage: upcoming.stage }, locale)} ·{" "}
        {time(a.duration)}
      </Text>
      {upcoming.target ? (
        <Text style={s.body}>
          {presentDrillTarget(upcoming, upcoming.rawTarget, a.duration, locale)}
        </Text>
      ) : null}
    </View>
  ) : null;
  return (
    <Page
      key={`${a.id}:${a.index}:${a.warmed ? "drill" : "warmup"}:${a.phase}:${complete ? "complete" : "active"}`}
      footer={footer}
      contentStyle={{ gap: compact ? 16 : 24, paddingTop: 4 }}
    >
      <View style={{ gap: 8 }}>
        <View style={s.row}>
          <Text style={s.small}>
            {a.warmed
              ? template(
                  "practice.drill",
                  { index: a.index + 1, total: a.ids.length },
                  locale,
                )
              : text("Before you start")}
          </Text>
          <Link label={text("End session")} onPress={end} />
        </View>
        <View
          accessibilityLabel={template(
            "practice.progress",
            {
              percent: Math.round(
                ((a.index + (timed ? 1 - a.remaining / a.duration : 0)) / a.ids.length) *
                  100,
              ),
            },
            locale,
          )}
          style={{ flexDirection: "row", gap: 6 }}
        >
          {a.ids.map((id, i) => {
            const fill =
              i < a.index
                ? 1
                : i === a.index && timed
                  ? Math.max(0, Math.min(1, 1 - a.remaining / a.duration))
                  : 0;
            return (
              <View
                key={`${id}-${i}`}
                style={{
                  height: 4,
                  flex: 1,
                  borderRadius: 2,
                  backgroundColor: C.line,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: 4,
                    width: `${fill * 100}%`,
                    backgroundColor: i < a.index ? C.green : C.lime,
                  }}
                />
              </View>
            );
          })}
        </View>
      </View>
      {!a.warmed ? (
        <>
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Footprints size={24} color={C.green} strokeWidth={1.5} />
              <Text style={s.h1}>{text("Warm up")}</Text>
            </View>
            <Text style={[s.stat, { fontSize: 44, lineHeight: 56 }]}>
              {text("2 min")}
            </Text>
            <Text style={s.body}>
              {text("Walk or jog easily, then gently move your ankles and hips.")}
            </Text>
            <Text style={s.small}>
              {text("Self-paced · Warm-up time is not logged.")}
            </Text>
          </View>
          <View
            style={{
              gap: 8,
              borderTopWidth: 1,
              borderColor: C.line,
              paddingTop: 24,
            }}
          >
            <Text style={s.small}>{text("First drill")}</Text>
            <Text style={s.h2}>{drillName(d, locale)}</Text>
            <Text style={s.small}>
              {time(a.duration)} {text("· Check your space before you begin.")}
            </Text>
          </View>
        </>
      ) : complete ? (
        <>
          <CompletionReveal reducedMotion={reducedMotion}>
            <View style={{ gap: 16, paddingTop: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <CircleCheck size={26} color={C.success} strokeWidth={1.8} />
                <Text accessibilityRole="header" style={[s.h2, { color: C.success }]}>
                  {text("Drill complete")}
                </Text>
              </View>
              <Text style={s.h1}>{drillName(d, locale)}</Text>
              <Text style={s.body}>
                {template(
                  "practice.summary",
                  {
                    time: time(a.blockElapsed ?? a.duration),
                    done: a.done + 1,
                    total: a.ids.length,
                  },
                  locale,
                )}
              </Text>
            </View>
          </CompletionReveal>
          {preview ?? (
            <View
              style={{
                gap: 8,
                borderTopWidth: 1,
                borderColor: C.line,
                paddingTop: 24,
              }}
            >
              <Text style={s.h2}>{text("That was your last drill.")}</Text>
              <Text style={s.body}>
                {text("Finish the session to save your practice.")}
              </Text>
            </View>
          )}
        </>
      ) : timed ? (
        <>
          <View style={{ gap: compact ? 6 : 8 }}>
            <Text
              accessibilityRole="header"
              style={[s.h1, compact ? { fontSize: 23, lineHeight: 29 } : null]}
            >
              {drillName(d, locale)}
              {compact ? (
                <Text style={s.small}>
                  {" "}
                  · {template("practice.stage", { stage: d.stage }, locale)}
                </Text>
              ) : null}
            </Text>
            {!compact ? (
              <Text style={s.small}>
                {template("practice.stage", { stage: d.stage }, locale)}
              </Text>
            ) : null}
            {d.target ? (
              <Text
                style={[
                  s.body,
                  {
                    fontSize: compact ? 15 : 17,
                    lineHeight: compact ? 22 : 25,
                    color: C.muted,
                  },
                ]}
              >
                {target}
              </Text>
            ) : null}
          </View>
          <View
            style={{
              alignItems: "center",
              gap: 8,
              paddingVertical: compact ? 8 : 16,
              backgroundColor: C.white,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: C.line,
            }}
          >
            <Text
              accessibilityRole="timer"
              accessibilityLabel={`${time(a.remaining)} remaining`}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              numberOfLines={1}
              style={{
                fontFamily: "IBMPlexMono_500Medium",
                fontSize: compact ? 64 : 80,
                lineHeight: compact ? 84 : 100,
                letterSpacing: -3,
                color: C.ink,
                width: "100%",
                textAlign: "center",
              }}
            >
              {time(a.remaining)}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {a.running ? (
                <Play
                  size={14}
                  color={a.remaining <= 10 ? C.flare : C.green}
                  fill={a.remaining <= 10 ? C.flare : C.green}
                />
              ) : (
                <Pause size={14} color={C.muted} />
              )}
              <Text
                accessibilityLiveRegion="polite"
                style={[
                  s.h3,
                  {
                    color: !a.running ? C.muted : a.remaining <= 10 ? C.flare : C.green,
                  },
                ]}
              >
                {status}
              </Text>
            </View>
            {a.backgroundClock ? (
              <Text style={s.small}>
                {text("Keeps time when locked · Next drill waits for you")}
              </Text>
            ) : null}
          </View>
          <Text style={[s.body, { textAlign: "center", color: C.ink }]}>{shown.cue}</Text>
          <View style={{ borderTopWidth: 1, borderColor: C.line }}>
            <Disclosure label={text("Drill instructions")}>
              <Steps drill={d} />
              <Text style={s.small}>{shown.tip}</Text>
            </Disclosure>
          </View>
        </>
      ) : (
        <>
          <View style={{ gap: 8 }}>
            <Title title={drillName(d, locale)} />
            <Text style={s.small}>
              {template("practice.stage", { stage: d.stage }, locale)} ·{" "}
              {time(a.duration)}
            </Text>
            <Text style={s.small}>
              {d.gear.length
                ? `${text("Ball")} + ${d.gear.map((gear) => gearLabel(gear, locale)).join(" + ")}`
                : text("Ball only")}{" "}
              · {spaceLabel(d.space, locale)}
            </Text>
          </View>
          <DrillInstructions key={d.id} drill={d} note={target} />
        </>
      )}
      {a.backgroundClock === undefined ? (
        <Disclosure
          label={`${text("Screen-lock timer")} · ${data.backgroundPractice ? text("On") : text("Off")}`}
        >
          <Chip
            label={
              backgroundClockBusy
                ? text("Checking notifications…")
                : text("Continue when screen locks")
            }
            selected={data.backgroundPractice === true}
            onPress={() => {
              if (!backgroundClockBusy)
                void setBackgroundPractice(!data.backgroundPractice);
            }}
          />
          <Text style={s.small}>
            {data.backgroundPractice
              ? text(
                  "Current block keeps time while locked or in another app. A notification marks the end; device settings may delay it. Next drill waits for you.",
                )
              : text(
                  "Optional · Off by default. Practice pauses when you leave the app. Turning this on requests notification permission.",
                )}
          </Text>
          {backgroundClockMessage ? (
            <Text style={s.small}>
              {presentPracticeNotice(backgroundClockMessage, locale)}
            </Text>
          ) : null}
        </Disclosure>
      ) : backgroundClockMessage ? (
        <Text style={s.small}>
          {presentPracticeNotice(backgroundClockMessage, locale)}
        </Text>
      ) : null}
    </Page>
  );
}

export function Recap({ navigation, route }: { navigation: any; route: any }) {
  const { data, update, catalog: drills } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const reducedMotion = usePracticeReducedMotion();
  const h = data.history.find((h) => h.id === route.params.id);
  if (!h) return null;
  const resultSummary = presentPracticeSummary(h, locale);
  return (
    <Page
      footer={<Button label={text("Done")} onPress={() => navigation.popToTop()} />}
      contentStyle={{ gap: 24, paddingTop: 24 }}
    >
      <CompletionReveal reducedMotion={reducedMotion} recap>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            backgroundColor: C.pitchSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={30} color={C.green} />
        </View>
      </CompletionReveal>
      <Title title={h.completed ? text("Session complete") : text("Practice saved")} />
      <View style={[s.row, { justifyContent: "flex-start", flexWrap: "wrap", gap: 24 }]}>
        <View style={{ gap: 4 }}>
          <Text style={s.stat}>{time(h.seconds)}</Text>
          <Text style={s.small}>{text("practiced")}</Text>
        </View>
        <View style={{ gap: 4 }}>
          <Text style={s.stat}>
            {h.done}/{h.total}
          </Text>
          <Text style={s.small}>{text("drills completed")}</Text>
        </View>
      </View>
      {resultSummary ? <Text style={s.small}>{resultSummary}</Text> : null}
      <SessionAchievementActions
        key={h.id}
        id={h.id}
        onReflect={() => navigation.navigate("PracticeNotebook", { sessionId: h.id })}
      />
      <View style={{ gap: 12 }}>
        <Text style={s.h2}>{text("How did it feel?")}</Text>
        <View style={s.chips}>
          {["Easy", "Just right", "Challenging"].map((v) => (
            <Chip
              key={v}
              label={
                v === "Easy"
                  ? text("Easy")
                  : v === "Just right"
                    ? text("Just right")
                    : text("Challenging")
              }
              selected={h.effort === v}
              onPress={() =>
                update((st) => ({
                  ...st,
                  history: st.history.map((x) =>
                    x.id === h.id ? { ...x, effort: v } : x,
                  ),
                }))
              }
            />
          ))}
        </View>
      </View>
      {h.drills?.length ? (
        <Disclosure label={text("Drill results")}>
          {h.drills.map((r, i) => (
            <View key={`${r.id}-${i}`} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.h3}>
                  {drills.find((d) => d.id === r.id)
                    ? drillName(
                        drills.find((d) => d.id === r.id)!,
                        locale,
                      )
                    : text("Archived drill")}
                </Text>
                <Text style={s.small}>
                  {template("practice.stage", { stage: r.difficulty }, locale)} ·{" "}
                  {r.status === "done"
                    ? text("Complete")
                    : r.status === "partial"
                      ? text("Partial")
                      : text("Skipped")}
                </Text>
              </View>
              <Text style={s.small}>{time(r.seconds)}</Text>
            </View>
          ))}
        </Disclosure>
      ) : null}
      <Link
        label={text("View progress")}
        onPress={() => {
          navigation.popToTop();
          navigation.navigate("Main", { screen: "Progress" });
        }}
      />
    </Page>
  );
}
