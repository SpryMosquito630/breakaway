import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import { allowed, getDrillDuration, initialData } from "../src/domain/model";
import {
  adjacentFlowStepIndex,
  finishOnboardingDraft,
  flowSteps,
  type FlowDraft,
} from "../src/domain/onboardingFlow";
import { onboardingPlanPreview } from "../src/domain/onboardingPlan";
import { localDateKey } from "../src/domain/planning";
import { projectTrainingDay } from "../src/domain/trainingWeekPlan";
import { templates } from "../src/i18n/templates";
import {
  createPlanBuildSequence,
  planBuildDuration,
  planBuildReadyHold,
  planBuildFrame,
  planBuildProgress,
  planBuildQuarterCount,
} from "../src/domain/onboardingPlanBuild";
import { planBuildCopy } from "../src/i18n/onboardingPlanBuild";
import { formatNumber } from "../src/i18n/catalog";

const draft: FlowDraft = {
  ageBand: "adult",
  position: "Midfielder",
  goal: "Passing",
  experience: "Some experience",
  gear: [],
  space: "Small space",
  days: ["Tue", "Thu"],
  minutes: 15,
  answers: {
    helpAreas: ["passing"],
    priority: "passing",
    obstacles: ["pass-rushed"],
    positionDetail: "CM",
  },
};
const now = new Date(2026, 11, 13, 10); // Sunday: the preview must find Tuesday.

test("measurements lead to making a plan, its real reveal, then final consent; Back permits edits", () => {
  const measurement = flowSteps.indexOf("measurements");
  assert.deepEqual(flowSteps.slice(measurement), [
    "measurements",
    "makingPlan",
    "plan",
    "account",
    "beforeStart",
  ]);
  assert.equal(
    adjacentFlowStepIndex(measurement, draft, 1),
    flowSteps.indexOf("makingPlan"),
  );
  assert.equal(adjacentFlowStepIndex(flowSteps.indexOf("plan"), draft, -1), measurement);
  assert.equal(
    adjacentFlowStepIndex(flowSteps.indexOf("beforeStart"), draft, -1),
    flowSteps.indexOf("account"),
  );
  assert.equal(templates["onboarding.session"].en, "Your plan is ready");
});

test("the reveal projects the actual next scheduled session on a rest day and never mutates saved data", () => {
  const data = initialData();
  const before = structuredClone(data);
  const preview = onboardingPlanPreview(data, draft, drills, false, now)!;
  const completed = finishOnboardingDraft(data, draft, drills, false, now)!;
  assert.equal(localDateKey(preview.date!), "2026-12-15");
  assert.deepEqual(preview.profile.days, ["Tue", "Thu"]);
  assert.ok(preview.session!.ids.length);
  assert.deepEqual(
    preview.session,
    projectTrainingDay(completed, drills, preview.date!, now),
  );
  assert.ok(
    preview.session!.ids.every((id) =>
      allowed(
        drills.find((drill) => drill.id === id)!,
        preview.profile,
      ),
    ),
  );
  assert.equal(
    preview.session!.duration,
    getDrillDuration(15, preview.session!.ids.length),
  );
  assert.deepEqual(data, before);
  assert.equal(data.onboarded, false);
  assert.deepEqual(data.history, []);
  assert.equal(onboardingPlanPreview(data, {}, drills, false, now), null);
});

test("revising priority, gear, position and duration rebuilds the same plan the app will use", () => {
  const revised: FlowDraft = {
    ...draft,
    position: "Forward",
    goal: "Dribbling",
    days: ["Mon", "Fri"],
    minutes: 30,
    gear: ["markers"],
    space: "Open space",
    answers: {
      helpAreas: ["beating-defender"],
      priority: "beating-defender",
      obstacles: ["cannot-get-past"],
      positionDetail: "ST",
    },
  };
  const data = initialData();
  const first = onboardingPlanPreview(data, draft, drills, false, now)!;
  const next = onboardingPlanPreview(data, revised, drills, false, now)!;
  const completed = finishOnboardingDraft(data, revised, drills, false, now)!;
  assert.equal(next.profile.goal, "Dribbling");
  assert.equal(next.profile.position, "Forward");
  assert.deepEqual(next.profile.gear, ["markers"]);
  assert.equal(localDateKey(next.date!), "2026-12-14");
  assert.deepEqual(next.session, projectTrainingDay(completed, drills, next.date!, now));
  assert.notDeepEqual(next.session!.ids, first.session!.ids);
  assert.equal(next.session!.duration, getDrillDuration(30, next.session!.ids.length));
  assert.ok(
    next.session!.ids.every((id) =>
      allowed(
        drills.find((drill) => drill.id === id)!,
        next.profile,
      ),
    ),
  );
});

/** Execute the real loading component's lifecycle with synthetic timers and AppState only. */
function loading({ active = true, reducedMotion = false, foreground = true } = {}) {
  const scheduled: {
    callback: () => void;
    delay: number;
    at: number;
    canceled: boolean;
    fired: boolean;
  }[] = [];
  let clock = 0;
  const frames: ReturnType<typeof planBuildFrame>[] = [];
  const progressValues: number[] = [];
  const schedule = (callback: () => void, delay: number) => {
    const timer = { callback, delay, at: clock + delay, canceled: false, fired: false };
    scheduled.push(timer);
    return () => {
      timer.canceled = true;
    };
  };
  const cleanups: (() => void)[] = [];
  const listeners = new Set<(state: string) => void>();
  let completed = 0,
    animations = 0,
    stopped = 0;
  const AppState = {
    currentState: foreground ? "active" : "background",
    addEventListener(_name: string, listener: (state: string) => void) {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
  };
  const jsx = (type: unknown, props: Record<string, unknown>) => ({ type, props });
  const require = (name: string) => {
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name === "react")
      return {
        useState: (initial: unknown) => [
          typeof initial === "function" ? (initial as () => unknown)() : initial,
          () => {},
        ],
        useMemo: (create: () => unknown) => create(),
        useRef: (current: unknown) => ({ current }),
        useEffect: (effect: () => (() => void) | undefined) => {
          const cleanup = effect();
          if (cleanup) cleanups.push(cleanup);
        },
      };
    if (name === "react-native")
      return {
        AppState,
        View: "View",
        Text: "Text",
        Platform: { OS: "ios" },
        useWindowDimensions: () => ({ width: 390, height: 844 }),
        StyleSheet: { create: (styles: unknown) => styles, absoluteFillObject: {} },
        Easing: { linear: "linear", bezier: () => "bezier" },
        Animated: {
          View: "AnimatedView",
          createAnimatedComponent: () => "AnimatedCircle",
          Value: class {
            setValue(value: number) {
              progressValues.push(value);
            }
            stopAnimation() {}
            interpolate(value: unknown) {
              return value;
            }
          },
          timing: () => ({
            start() {
              animations += 1;
            },
            stop() {
              stopped += 1;
            },
          }),
        },
      };
    if (name === "lucide-react-native")
      return new Proxy({}, { get: (_target, key) => String(key) });
    if (name === "react-native-svg")
      return {
        default: "Svg",
        Circle: "Circle",
        Defs: "Defs",
        RadialGradient: "RadialGradient",
        Stop: "Stop",
      };
    if (name.endsWith("domain/onboardingPlanBuild"))
      return {
        planBuildDuration,
        planBuildFrame,
        planBuildProgress,
        planBuildQuarterCount,
        createPlanBuildSequence: (
          config: Parameters<typeof createPlanBuildSequence>[0],
        ) =>
          createPlanBuildSequence({
            ...config,
            now: () => clock,
            schedule,
            onFrame: (frame) => {
              frames.push(frame);
              config.onFrame(frame);
            },
          }),
      };
    if (name.endsWith("i18n/onboardingPlanBuild")) return { planBuildCopy };
    if (name.endsWith("i18n/catalog")) return { formatNumber };
    throw Error(name);
  };
  const compiled = ts.transpileModule(
    readFileSync("src/components/OnboardingPlanBuild.tsx", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const exports: Record<string, any> = {};
  new Function("require", "exports", compiled)(require, exports);
  exports.OnboardingPlanBuild({
    active,
    reducedMotion,
    locale: "en",
    name: "Sam",
    details: {
      profile: "Some experience",
      position: "Midfielder",
      focus: "Passing",
      setup: "Small space · ball",
      week: "Tue / Thu",
      session: "15 minutes",
    },
    onComplete: () => {
      completed += 1;
    },
  });
  return {
    scheduled,
    frames,
    progressValues,
    advance(milliseconds: number) {
      const end = clock + milliseconds;
      while (true) {
        const timer = scheduled.find(
          (item) => !item.canceled && !item.fired && item.at <= end,
        );
        if (!timer) break;
        clock = timer.at;
        timer.fired = true;
        timer.callback();
      }
      clock = end;
    },
    get completed() {
      return completed;
    },
    get animations() {
      return animations;
    },
    get stopped() {
      return stopped;
    },
    change(state: string) {
      AppState.currentState = state;
      for (const listener of listeners) listener(state);
    },
    unmount() {
      cleanups.forEach((cleanup) => cleanup());
    },
  };
}

test("the percentage and straight line consume identical eased frames and hold completed progress for 500ms", () => {
  const run = loading();
  assert.equal(run.animations, 0);
  assert.equal(run.frames[0].stage, 0);
  run.advance(planBuildDuration / 2);
  const middle = run.frames.at(-1)!;
  assert.equal(middle.stage, 2);
  assert.ok(middle.percent >= 49 && middle.percent <= 50);
  assert.equal(middle.ready, false);
  run.advance(planBuildDuration / 2);
  assert.deepEqual(run.frames.at(-1), {
    progress: 1,
    percent: 100,
    stage: 3,
    completedItems: 5,
    ready: true,
  });
  assert.equal(run.completed, 0);
  run.advance(499);
  assert.equal(run.completed, 0);
  run.advance(1);
  assert.equal(run.completed, 1);
  assert.equal(run.progressValues.length, run.frames.length);
  run.frames.forEach((frame, index) => {
    assert.equal(run.progressValues[index], frame.progress);
    assert.equal(
      frame.percent,
      frame.ready ? 100 : Math.min(99, Math.floor(run.progressValues[index] * 100)),
    );
  });
  run.scheduled.at(-1)!.callback();
  run.change("active");
  run.advance(planBuildDuration + planBuildReadyHold);
  assert.equal(run.completed, 1);
  run.unmount();
});

test("background pauses the owned timeline, and stale callbacks cannot finish after resume or unmount", () => {
  const run = loading();
  run.advance(3000);
  const beforePause = run.scheduled.at(-1)!;
  run.change("background");
  assert.equal(beforePause.canceled, true);
  run.advance(20000);
  beforePause.callback();
  assert.equal(run.completed, 0);
  run.change("active");
  beforePause.callback();
  assert.equal(run.completed, 0);
  run.advance(planBuildDuration + planBuildReadyHold - 3001);
  assert.equal(run.completed, 0);
  run.advance(1);
  assert.equal(run.completed, 1);
  run.unmount();
  const canceled = loading();
  canceled.advance(6000);
  const pending = canceled.scheduled.at(-1)!;
  canceled.unmount();
  pending.callback();
  canceled.advance(20000);
  assert.equal(canceled.completed, 0);
});

test("blur and initially backgrounded scenes cannot advance; foreground starts one finite sequence", () => {
  const blurred = loading({ active: false });
  assert.equal(blurred.scheduled.length, 0);
  blurred.change("active");
  blurred.advance(planBuildDuration + planBuildReadyHold);
  assert.equal(blurred.completed, 0);
  blurred.unmount();
  const background = loading({ foreground: false });
  assert.equal(background.scheduled.length, 0);
  background.change("active");
  background.advance(planBuildDuration + planBuildReadyHold);
  assert.equal(background.completed, 1);
  background.unmount();
});

test("reduced motion shows ready immediately, completes after 250ms, and StrictMode/reentry callbacks stay fenced", () => {
  const first = loading({ reducedMotion: true });
  assert.equal(first.animations, 0);
  assert.equal(first.frames[0].ready, true);
  assert.equal(first.scheduled[0].delay, 250);
  first.unmount();
  const next = loading({ reducedMotion: true });
  first.scheduled[0].callback();
  assert.equal(first.completed, 0);
  assert.equal(next.completed, 0);
  next.advance(249);
  assert.equal(next.completed, 0);
  next.advance(1);
  assert.equal(next.completed, 1);
  next.unmount();
});

test("the five stable training rows reflect actual input in EN/ES without nutrition or skill claims", () => {
  const details = {
    profile: "Intermediate",
    position: "Midfielder",
    focus: "Passing",
    setup: "Small space · ball · wall",
    week: "Tue / Thu",
    session: "20 minutes",
  };
  for (const locale of ["en", "es"] as const) {
    const copy = planBuildCopy(details, locale);
    assert.equal(copy.rows.length, 5);
    assert.equal(copy.statuses.length, 4);
    Object.entries(details)
      .filter(([key]) => key !== "profile")
      .map(([, value]) => value)
      .forEach((value) =>
        assert.ok(
          copy.rows.some((row) => row.includes(value)),
          value,
        ),
      );
    assert.doesNotMatch(copy.rows.join(" "), /bench|gap|faster|scout|guarantee|rating/i);
  }
  assert.equal(planBuildDuration + planBuildReadyHold, 10500);
});

test("the four measured quarters accelerate then slow into each milestone and stay monotonic", () => {
  const duration = planBuildDuration / planBuildQuarterCount;
  let previous = -1;
  for (let elapsed = 0; elapsed <= planBuildDuration; elapsed += 10) {
    const progress = planBuildProgress(elapsed);
    assert.ok(progress >= previous && progress >= 0 && progress <= 1, String(elapsed));
    previous = progress;
  }
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const start = quarter * duration;
    assert.equal(planBuildProgress(start), quarter / 4);
    assert.equal(planBuildProgress(start + duration), (quarter + 1) / 4);
    const early =
      planBuildProgress(start + duration * 0.5) -
      planBuildProgress(start + duration * 0.25);
    const late =
      planBuildProgress(start + duration) - planBuildProgress(start + duration * 0.75);
    assert.ok(early > late * 10, `quarter ${quarter + 1} must ease down`);
    if (quarter > 0) {
      const previousTail =
        planBuildProgress(start) - planBuildProgress(start - duration * 0.2);
      const restart =
        planBuildProgress(start + duration * 0.2) - planBuildProgress(start);
      assert.ok(restart > previousTail * 4, `quarter ${quarter + 1} restarts quickly`);
    }
  }
  assert.equal(planBuildFrame(planBuildDuration - 1).percent, 99);
  assert.equal(planBuildFrame(planBuildDuration).percent, 100);
  [1, 2, 4, 5].forEach((count, quarter) => {
    assert.equal(planBuildFrame(quarter * duration).completedItems, count);
  });
  for (const [elapsed, expected] of [
    [500, 3],
    [1500, 21],
    [3500, 40],
    [4500, 49],
    [5500, 53],
    [6500, 71],
    [8500, 90],
    [9500, 99],
  ]) {
    assert.ok(
      Math.abs(planBuildFrame(elapsed).percent - expected) <= 1,
      `${elapsed}ms ≈ ${expected}% from the recording`,
    );
  }
});
