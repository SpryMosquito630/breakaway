import { BlurTargetView } from "expo-blur";
import { PracticeStartOverlay } from "../components/PracticeStartOverlay";
import { PracticeTimerValue } from "../components/PracticeTimerValue";
import { usePracticeStartCountdown } from "../hooks/usePracticeStartCountdown";
import {
  canAutoStartPractice,
  samePreparedPractice,
} from "../domain/practiceStartCountdown";
import { useIsFocused, usePreventRemove } from "@react-navigation/native";
import { practiceFlowCopy } from "../i18n/practiceFlow";
import { practiceSetWork, startPracticeSets } from "../domain/practiceSets";
import { keepPracticeTraining, discardPracticeSession } from "../domain/practiceExit";
import { trainingChecklistCopy } from "../i18n/trainingChecklist";
import { sessionAchievementContext } from "../domain/achievementContext";
import { practiceDrillDescription } from "../i18n/practiceDrillDescription";
import { drillName } from "../i18n/drillNames";
import { template } from "../i18n/templates";
import { useLocale } from "../i18n/LocaleProvider";
import { drillTarget } from "../domain/targets";
import { PracticeDrillVideo } from "../components/PracticeDrillVideo";
import { SessionAchievementActions } from "../components/SessionAchievementActions";
import { PracticeCompletion } from "../components/PracticeCompletion";
import {
  finalPracticeBlockEnded,
  finalPracticeResult,
  finishPracticeData,
  persistedPracticeXp,
} from "../domain/practiceCompletion";
import { useFinalPracticeCompletion } from "../hooks/useFinalPracticeCompletion";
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
import { Check, Pause, Play, ArrowRight, CircleCheck } from "lucide-react-native";
import { useApp } from "../state/AppState";
import { Active, currentDrillResult, recap, time } from "../domain/model";
import {
  advancePractice,
  skipPracticeSegment,
  samePracticeBlock,
  practiceResultSummary,
} from "../domain/practiceActions";
import { usePracticeClock } from "../hooks/usePracticeClock";
import { Button, Chip, Disclosure, Link, Page, Title, useTheme } from "../components/ui";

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
export function Practice({ navigation, route }: { navigation: any; route?: any }) {
  const {
    data,
    update,
    catalog: drills,
    backgroundClockBusy,
    practicePreview,
  } = useApp();
  const { width, height } = useWindowDimensions();
  const compact = width < 360 || height < 740;
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const flow = practiceFlowCopy(locale);
  const checklistCopy = trainingChecklistCopy(locale);
  const reducedMotion = usePracticeReducedMotion();
  const clock = usePracticeClock();
  const a = clock.active;
  const focused = useIsFocused();
  const consumedStart = useRef<string | null>(null);
  const exitBypass = useRef(false);
  const exitPrompt = useRef(false);
  const skipPrompt = useRef<object | null>(null);
  const focusedRef = useRef(focused);
  focusedRef.current = focused;
  useEffect(
    () => () => {
      focusedRef.current = false;
      skipPrompt.current = null;
    },
    [],
  );
  const d = a ? resolvePracticeDrill(a, a.index, drills) : null;
  const blurTarget = useRef<import("react").ComponentRef<typeof View> | null>(null);
  const startCountdown = usePracticeStartCountdown({
    active: a,
    current: clock.current,
    navigation,
    onComplete: (expected) => {
      const live = clock.current();
      if (exitPrompt.current || !samePreparedPractice(live, expected)) return;
      const drill = resolvePracticeDrill(live, live.index, drills);
      if (!drill) return;
      clock.commit({
        ...startPracticeSets(live, drill.rawTarget),
        backgroundClock: live.backgroundClock ?? data.backgroundPractice === true,
        achievementContext: sessionAchievementContext(live, data),
        warmed: true,
        phase: "timer",
        running: true,
        last: Date.now(),
      });
    },
  });

  useEffect(() => {
    navigation.setOptions({ title: d ? drillName(d, locale) : text("Practice") });
  }, [navigation, d?.id, d?.name, locale]);

  const requestedStart = route?.params?.autoStartSessionId;
  useEffect(() => {
    if (!requestedStart || !focused || backgroundClockBusy) return;
    if (consumedStart.current === requestedStart) return;
    // Consume the navigation intent before beginning: re-renders, Cancel, Back
    // and a later Resume must never replay an old countdown request.
    consumedStart.current = requestedStart;
    navigation.setParams({ autoStartSessionId: undefined });
    const live = clock.current();
    if (exitPrompt.current || !d || !canAutoStartPractice(live, requestedStart)) return;
    startCountdown.begin(live);
  }, [
    requestedStart,
    focused,
    backgroundClockBusy,
    a,
    d?.id,
    navigation,
    startCountdown.begin,
  ]);

  usePreventRemove(Boolean(a), ({ data: removal }) => {
    startCountdown.cancel();
    if (exitBypass.current) {
      navigation.dispatch(removal.action);
      return;
    }
    if (exitPrompt.current || skipPrompt.current) return;
    const live = clock.current();
    if (!live) {
      navigation.dispatch(removal.action);
      return;
    }
    const wasRunning = live.running;
    const paused = clock.pauseCurrent();
    if (!paused) return;
    exitPrompt.current = true;
    Alert.alert(
      flow.leaveTitle,
      flow.leaveMessage,
      [
        {
          text: flow.keep,
          style: "cancel",
          onPress: () => {
            if (!exitPrompt.current) return;
            exitPrompt.current = false;
            const resumed = keepPracticeTraining(clock.current(), paused, wasRunning);
            if (resumed) clock.commit(resumed);
          },
        },
        {
          text: flow.save,
          onPress: () => {
            if (!exitPrompt.current || !samePracticeBlock(clock.current(), paused))
              return;
            exitBypass.current = true;
            clock.commit(paused);
            exitPrompt.current = false;
            navigation.dispatch(removal.action);
          },
        },
        {
          text: flow.discard,
          style: "destructive",
          onPress: () => {
            if (!exitPrompt.current || !samePracticeBlock(clock.current(), paused))
              return;
            exitBypass.current = true;
            update((st) => discardPracticeSession(st, paused.id));
            clock.commit(null);
            exitPrompt.current = false;
            navigation.dispatch(removal.action);
          },
        },
      ],
      { cancelable: false },
    );
  });

  const finish = (active: Active, expected = active) => {
    if (
      exitPrompt.current ||
      skipPrompt.current ||
      exitBypass.current ||
      !samePracticeBlock(clock.current(), expected)
    )
      return false;
    let accepted = false;
    update((st) => {
      const next = finishPracticeData(st, expected, active);
      accepted = next !== st;
      return next;
    });
    if (!accepted) return false;
    exitBypass.current = true;
    navigation.replace("Recap", { id: active.id, celebrate: true });
    return true;
  };
  useFinalPracticeCompletion({
    active: a,
    focused,
    blocked:
      exitPrompt.current ||
      Boolean(skipPrompt.current) ||
      backgroundClockBusy ||
      startCountdown.busy,
    current: clock.current,
    finish: (active) => {
      const result = finalPracticeResult(active);
      return result ? finish(result, active) : false;
    },
  });

  // The final timer hands off directly; never paint an extra Finish-session stop.
  if (finalPracticeBlockEnded(a))
    return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  if (!a || !d)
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
  const timed = a.warmed && a.phase === "timer";
  const complete = timed && a.remaining <= 0;
  const completedWork = complete && currentDrillResult(a)?.status === "done";
  const upcoming = resolvePracticeDrill(a, a.index + 1, drills);
  const set = a.setClock;
  const totalSets = timed
    ? (set?.work.length ?? 1)
    : practiceSetWork(a.duration, d.rawTarget).length;
  const explanation = practiceDrillDescription(d, locale);
  const next = (skip = false, current?: Active) => {
    const live = clock.current();
    if (!samePracticeBlock(live, a)) return;
    const command = advancePractice(live, current ?? a, skip);
    if (!command) return;
    if (command.kind === "finish") finish(command.active, live);
    else clock.commit(command.active);
  };
  const startBlock = () => {
    const live = clock.current();
    if (!live || live !== a || live.phase === "timer" || exitPrompt.current) return;
    startCountdown.begin(live);
  };
  const toggle = () => {
    const live = clock.current();
    if (
      exitPrompt.current ||
      skipPrompt.current ||
      !samePracticeBlock(live, a) ||
      live.remaining <= 0
    )
      return;
    if (live.running) clock.pauseCurrent();
    else clock.commit({ ...live, running: true, last: Date.now() });
  };
  const skipSegment = () => {
    if (exitPrompt.current || exitBypass.current || skipPrompt.current) return;
    const live = clock.current();
    if (!samePracticeBlock(live, a) || live.remaining <= 0) return;
    if (live.setClock?.phase === "rest") {
      const next = skipPracticeSegment(live, a);
      if (next) clock.commit(next);
      return;
    }
    const wasRunning = live.running;
    const paused = clock.pauseCurrent();
    if (!paused) return;
    const canResume = () => focusedRef.current && AppState.currentState === "active";
    // Pausing may reach a natural boundary; never ask to skip the next segment.
    if (!samePracticeBlock(paused, a) || paused.remaining <= 0) {
      const resumed = keepPracticeTraining(paused, paused, wasRunning && canResume());
      if (resumed) clock.commit(resumed);
      return;
    }
    const prompt = {};
    skipPrompt.current = prompt;
    const resolve = (confirm: boolean) => {
      // Web cancellation also invokes onDismiss; either callback resolves once.
      if (skipPrompt.current !== prompt) return;
      skipPrompt.current = null;
      const current = clock.current();
      if (!samePracticeBlock(current, paused)) return;
      const next = confirm ? skipPracticeSegment(current, paused) : current;
      if (!next) return;
      const resumed = keepPracticeTraining(next, next, wasRunning && canResume());
      if (resumed) clock.commit(resumed);
    };
    Alert.alert(
      flow.skipSetTitle,
      flow.skipSetMessage,
      [
        { text: flow.keep, style: "cancel", onPress: () => resolve(false) },
        { text: flow.skipSet, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  };
  const footer = (
    <View style={{ gap: 4 }}>
      <Button
        size="large"
        kind="lime"
        label={
          !timed
            ? checklistCopy.startDrill
            : complete
              ? upcoming
                ? text("Next drill")
                : text("Finish session")
              : a.running
                ? text("Pause")
                : text("Resume")
        }
        disabled={!timed && (backgroundClockBusy || startCountdown.busy)}
        feedback={!timed ? false : "light"}
        accessibilityLabel={
          !timed
            ? template(
                "practice.startLabel",
                { name: drillName(d, locale), time: time(a.duration) },
                locale,
              )
            : complete
              ? upcoming
                ? template("practice.next", { name: drillName(upcoming, locale) }, locale)
                : text("Finish and save session")
              : a.running
                ? text("Pause practice timer")
                : text("Resume practice timer")
        }
        icon={!timed ? Play : complete ? ArrowRight : a.running ? Pause : Play}
        onPress={!timed ? startBlock : complete ? () => next() : toggle}
      />
      {timed && !complete && !startCountdown.countdown ? (
        <View style={{ alignItems: "center" }}>
          <Link
            label={a.setClock?.phase === "rest" ? flow.skipRest : flow.skipSet}
            feedback="light"
            onPress={skipSegment}
          />
        </View>
      ) : null}
    </View>
  );
  const countdown = timed ? (set?.remaining ?? a.remaining) : 0;
  const rest = set?.phase === "rest";
  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView
        ref={blurTarget}
        style={{ flex: 1 }}
        accessibilityElementsHidden={startCountdown.countdown !== null}
        importantForAccessibility={
          startCountdown.countdown ? "no-hide-descendants" : "auto"
        }
      >
        <Page footer={footer} contentStyle={{ gap: compact ? 12 : 20, paddingTop: 4 }}>
          {!practicePreview ? (
            <PracticeDrillVideo key={`${a.id}:${a.index}`} id={d.id} />
          ) : null}
          <Text style={s.body}>{explanation}</Text>
          {complete ? (
            <CompletionReveal reducedMotion={reducedMotion}>
              <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
                {completedWork ? (
                  <CircleCheck size={30} color={C.success} strokeWidth={1.8} />
                ) : null}
                <Text accessibilityRole="header" style={s.h1}>
                  {completedWork ? text("Drill complete") : flow.drillFinished}
                </Text>
                {upcoming ? (
                  <Text style={s.body}>
                    {text("Next drill")}: {drillName(upcoming, locale)}
                  </Text>
                ) : null}
              </View>
            </CompletionReveal>
          ) : (
            <View
              style={{ alignItems: "center", gap: 8, paddingVertical: compact ? 0 : 8 }}
            >
              <Text accessibilityRole="header" style={s.h1}>
                {rest ? flow.rest : flow.set((set?.index ?? 0) + 1, totalSets)}
              </Text>
              <PracticeTimerValue
                stamp={`${a.id}:${a.index}:${a.ids[a.index]}:${set?.index ?? 0}:${set?.phase ?? "work"}:${Math.ceil(countdown)}:${a.running}`}
                enabled={focused && timed && a.running && !rest}
                onPresented={() => clock.presented(a)}
                accessibilityRole="timer"
                accessibilityLabel={
                  timed ? flow.remaining(time(countdown)) : flow.readyTimer
                }
                adjustsFontSizeToFit
                minimumFontScale={0.65}
                numberOfLines={1}
                style={{
                  fontFamily: "IBMPlexMono_500Medium",
                  fontSize: compact ? 72 : 88,
                  lineHeight: compact ? 94 : 112,
                  fontVariant: ["tabular-nums"],
                  letterSpacing: -2,
                  color: rest ? C.green : C.ink,
                  width: "100%",
                  textAlign: "center",
                }}
              >
                {time(countdown)}
              </PracticeTimerValue>
              {timed && !a.running ? (
                <Text accessibilityLiveRegion="polite" style={s.small}>
                  {text("Paused")}
                </Text>
              ) : null}
            </View>
          )}
        </Page>
      </BlurTargetView>
      {startCountdown.countdown ? (
        <PracticeStartOverlay
          countdown={startCountdown.countdown}
          blurTarget={blurTarget}
          reducedMotion={reducedMotion}
          onPresented={startCountdown.presented}
          onCancel={startCountdown.cancel}
          onBack={() => {
            startCountdown.cancel();
            navigation.goBack();
          }}
        />
      ) : null}
    </View>
  );
}

export function Recap({ navigation, route }: { navigation: any; route: any }) {
  const { data, savedData, error, update, catalog: drills, practicePreview } = useApp();
  const { s } = useTheme();
  const { text, locale } = useLocale();
  const h = data.history.find((h) => h.id === route.params.id);
  if (!h) return null;
  const saved = Boolean(
    practicePreview || savedData.history.some((session) => session.id === h.id),
  );
  const xp = practicePreview
    ? 0
    : saved
      ? persistedPracticeXp(savedData, h.id, drills)
      : null;
  return (
    <PracticeCompletion
      session={h}
      xp={xp}
      saved={saved}
      saveError={Boolean(error)}
      preview={Boolean(practicePreview)}
      animate={route.params.celebrate === true}
      onRetry={() => update((current) => current)}
      onContinue={() => navigation.popToTop()}
    >
      {saved && !error ? (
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
      ) : null}
      {!practicePreview && saved && !error ? (
        <Disclosure label={locale === "es" ? "Más opciones" : "More options"}>
          <SessionAchievementActions
            key={h.id}
            id={h.id}
            onReflect={() => navigation.navigate("PracticeNotebook", { sessionId: h.id })}
          />
          <Link
            label={text("View progress")}
            onPress={() => {
              navigation.popToTop();
              navigation.navigate("Main", { screen: "Progress" });
            }}
          />
        </Disclosure>
      ) : null}
    </PracticeCompletion>
  );
}
