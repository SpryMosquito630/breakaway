import { aiAccountCopy } from "../src/i18n/aiAccount";
import { readAIUsage } from "../src/coachAi/usage";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as analysisCopy from "../src/i18n/analysisCoachCopy";
import { readServiceResponse, ServiceError } from "../src/coachAi/serviceResponse";
import { reviewThenTrack, waitForShotTask } from "../src/coachAi/shotReviewPreparation";
import { createShotTransferGate } from "../src/domain/shotTransfer";
import { saveLatest } from "../src/replays/saveLatest";
import * as shotTracking from "../src/domain/shotTracking";
import * as shotPose from "../src/domain/shotPose";
import * as shotTechnique from "../src/domain/shotTechnique";
import * as shotDisclosure from "../src/domain/shotDisclosure";
import {
  createAnalysisProgressFlow,
  ANALYSIS_COMPLETE_HOLD_MS,
  analysisFinishDuration,
} from "../src/domain/analysisProgress";
import { fakeClock } from "./helpers/nativeHookHarness";
import * as shotTarget from "../src/domain/shotTarget";

const ambiguousMessage =
  "More than one person is visible. Choose a clip with one whole person clearly visible.";
type Element = { type: string; props: Record<string, any> };

// Exercise actual screen hooks and callbacks without introducing a native renderer.
function reviewHarness(
  failure: unknown,
  locale: "en" | "es" = "en",
  options: {
    saved?: boolean;
    ready?: boolean;
    focused?: boolean;
    foreground?: boolean;
    metadataIssue?: string;
    targetAvailable?: boolean;
    preparation?: string;
    account?: { userId: string | null; revision: number };
    service?: Record<string, unknown>;
    discover?: () => Promise<any>;
    form?: () => Promise<unknown>;
    prepare?: () => Promise<any>;
    request?: (route: string, signal: AbortSignal) => Promise<unknown>;
  } = {},
) {
  const progressClock = fakeClock();
  let cursor = 0;
  let dirty = false;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  const beforeReplace = { current: null as (() => Promise<boolean>) | null };
  let failSave = false;
  let requests = 0;
  let closed = 0;
  let discoveries = 0;
  let forms = 0;
  let headerOptions: any = {};
  let focused = options.focused ?? true;
  let account = options.account ?? { userId: null, revision: 0 };
  let disposed = false;
  let appListener: ((state: string) => void) | undefined;
  const calls: string[] = [];
  const listeners: Record<string, (event: any) => void> = {};
  const updates: any[] = [];
  const player = {
    status: options.ready === false ? "loading" : "readyToPlay",
    duration: 2,
    currentTime: 0,
    availableVideoTracks: [{ size: { width: 1920, height: 1080 } }],
    addListener: (event: string, listener: (event: any) => void) => {
      listeners[event] = listener;
      return {
        remove() {
          delete listeners[event];
        },
      };
    },
    pause() {},
    play() {},
    release() {},
    seekBy() {},
  };
  const react = {
    useRef(initial: unknown) {
      return (slots[cursor++] ??= { current: initial });
    },
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (next: any) => {
          const value = typeof next === "function" ? next(slots[index]) : next;
          if (!Object.is(value, slots[index])) dirty = true;
          slots[index] = value;
        },
      ];
    },
    useMemo(make: () => unknown, deps: unknown[]) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i])))
        slots[index] = { value: make(), deps };
      return slots[index].value;
    },
    useEffect(run: () => unknown, deps?: unknown[]) {
      const index = cursor++;
      const previous = slots[index];
      if (
        !previous ||
        !deps ||
        deps.some((value, i) => !Object.is(value, previous.deps?.[i]))
      )
        effects.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: run() };
        });
    },
  };
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: any, props: Element["props"]): Element => {
    if (typeof type === "function" && type.name === "ShotSharingNotice")
      return type(props);
    if (type === "AnalysisProcessing" && props.state)
      return {
        type,
        props: {
          ...props,
          children:
            props.state.phase === "reveal"
              ? {
                  type: "TechniqueScoreReveal",
                  props: {
                    score: props.state.score,
                    onComplete: () => props.onRevealComplete(props.state.ticket),
                  },
                }
              : {
                  type: "CancelAnalysis",
                  props: {
                    accessibilityLabel: "Cancel analysis",
                    onPress: props.onCancel,
                  },
                },
        },
      };
    return { type, props };
  };
  const compiled = ts.transpileModule(
    readFileSync("src/screens/ShotAnalysis.tsx", "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const fallback = new Proxy({}, { get: (_target, name) => String(name) });
  runInNewContext(compiled + "\nexports.ReviewForTest = ShotReview;", {
    module,
    exports: module.exports,
    AbortController,
    Error,
    setTimeout,
    clearTimeout,
    require(name: string) {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
      if (name === "react-native")
        return {
          ...fallback,
          View: "View",
          Text: "Text",
          Modal: "Modal",
          Platform: { OS: "ios" },
          StyleSheet: { create: (value: object) => value },
          AppState: {
            currentState: options.foreground === false ? "background" : "active",
            addEventListener: (_event: string, listener: (state: string) => void) => {
              appListener = listener;
              return {
                remove() {
                  appListener = undefined;
                },
              };
            },
          },
          useWindowDimensions: () => ({ width: 390, height: 844, fontScale: 1 }),
        };
      if (name === "expo-video")
        return { createVideoPlayer: () => player, VideoView: "VideoView" };
      if (name === "expo-crypto") return { randomUUID: () => "test-operation" };
      if (name === "@react-navigation/native") return { useIsFocused: () => focused };
      if (name === "react-native-safe-area-context")
        return { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale }) };
      if (name.includes("useReducedMotion")) return { useReducedMotion: () => false };
      if (name.includes("domain/analysisProgress"))
        return {
          createAnalysisProgressFlow: (change: any) =>
            createAnalysisProgressFlow(change, progressClock),
        };
      if (name.includes("playerAccount"))
        return {
          usePlayerAiAccount: () => ({
            ...account,
            verified: false,
            eligible: true,
          }),
        };
      if (name.includes("aiAccount")) return { aiAccountCopy };
      if (name.includes("analysisCoachCopy")) return analysisCopy;
      if (name === "../components/ui" || name === "../theme/ThemeProvider")
        return { ...fallback, useTheme: () => ({ C: {}, s: {} }) };
      if (name === "../components/ShotSharingNotice") {
        const notice = { exports: {} as any };
        runInNewContext(
          ts.transpileModule(
            readFileSync("src/components/ShotSharingNotice.tsx", "utf8"),
            {
              compilerOptions: {
                module: ts.ModuleKind.CommonJS,
                target: ts.ScriptTarget.ES2022,
                jsx: ts.JsxEmit.ReactJSX,
              },
            },
          ).outputText,
          {
            module: notice,
            exports: notice.exports,
            require: (dependency: string) => {
              if (dependency === "react/jsx-runtime") return { jsx, jsxs: jsx };
              if (dependency === "react-native")
                return {
                  Modal: "Modal",
                  ScrollView: "ScrollView",
                  Text: "Text",
                  View: "View",
                  StyleSheet: { create: (value: any) => value },
                };
              if (dependency.endsWith("shotDisclosure")) return shotDisclosure;
              if (dependency.endsWith("LocaleProvider"))
                return { useLocale: () => ({ locale }) };
              if (dependency.endsWith("analysisCoachCopy")) return analysisCopy;
              if (dependency.endsWith("ThemeProvider") || dependency === "./ui")
                return { Button: "Button", useTheme: () => ({ C: {}, s: {} }) };
              throw Error(`Unexpected sharing dependency ${dependency}`);
            },
          },
        );
        return notice.exports;
      }
      if (name.includes("replays/storage"))
        return {
          replays: {
            retain: () => () => {},
            save: async () => {},
            update: async (_id: string, report: unknown) => {
              if (failSave) throw Error("Device full");
              updates.push(report);
            },
          },
        };
      if (name.includes("shotTransfer")) return { createShotTransferGate };
      if (name.includes("saveLatest")) return { saveLatest };
      if (name.includes("hostedOperations"))
        return { createHostedOperationIds: () => () => "operation" };
      if (name.includes("hostedAnalysis")) return { HOSTED_ANALYSIS_CONFIG: null };
      if (name.includes("shotTracking")) return shotTracking;
      if (name.includes("shotDisclosure")) return shotDisclosure;
      if (name.includes("shotTarget"))
        return {
          ...shotTarget,
          targetSelectionAvailable: () => options.targetAvailable === true,
        };
      if (name.includes("shotSpeed"))
        return { emptyShotSpeed: () => ({ distance: "", start: null, end: null }) };
      if (name.includes("videoPreview"))
        return { videoPreviewSize: () => ({ width: 390, height: 220 }) };
      if (name.includes("shotVideoMetadata"))
        return { shotVideoDisplaySize: (_os: string, size: unknown) => size };
      if (name.includes("compatibility"))
        return { replayMetadataIssue: () => options.metadataIssue ?? "" };
      if (name.includes("shotPose")) return shotPose;
      if (name.includes("shotTechnique")) return shotTechnique;
      if (name.includes("shotReviewPreparation"))
        return { reviewThenTrack, waitForShotTask };
      if (name.includes("serviceResponse")) return { ServiceError };
      if (name === "../coachAi/usage") return { readAIUsage };
      if (name === "../coachAi/service")
        return {
          ClipValidationError: class ClipValidationError extends Error {},
          discoverService: async () => {
            discoveries++;
            return options.discover
              ? options.discover()
              : {
                  base: "https://analysis.example",
                  jointViewAvailable: true,
                  shotReviewAvailable: true,
                  shotReviewProvider: "gemini",
                  ...options.service,
                };
          },
          shotSourceHash: async () => "a".repeat(64),
          clipForm: async () => {
            forms++;
            return options.form ? options.form() : {};
          },
          prepareShotReview: async () =>
            options.prepare
              ? options.prepare()
              : {
                  status: options.preparation ?? "service_unavailable",
                  service: { ...options.service },
                },
          requestService: async (
            _service: unknown,
            route: string,
            _form: unknown,
            signal: AbortSignal,
          ) => {
            requests++;
            calls.push(route);
            if (options.request) return options.request(route, signal);
            throw failure;
          },
        };
      return fallback;
    },
  });
  const props = {
    navigation: {
      setOptions: (options: any) => {
        headerOptions = { ...headerOptions, ...options };
      },
    },
    clip: {
      id: "fixture",
      uri: "file:fixture.mp4",
      width: 1920,
      height: 1080,
      duration: 2,
      saved: options.saved ?? true,
      input: { uri: "file:fixture.mp4" },
      report:
        options.saved === false
          ? undefined
          : {
              version: 1,
              pose: { frames: [] },
              technique: {
                ...automaticTechnique,
                score: 70,
                categories: automaticTechnique.categories.map((category) => ({
                  ...category,
                  score: 70,
                })),
              },
            },
    },
    picking: false,
    beforeReplace,
    replacementActions: jsx("ReplacementActions", {}),
    onClose: () => closed++,
    onSaved() {
      props.clip.saved = true;
    },
  };
  let tree: Element;
  function render() {
    if (disposed) return;
    let renders = 0;
    do {
      assert.ok(renders++ < 15, "render settles");
      dirty = false;
      cursor = 0;
      tree = module.exports.ReviewForTest(props);
      effects.splice(0).forEach((run) => run());
    } while (dirty);
  }
  function nodes(node: Element = tree): Element[] {
    return [
      node,
      ...[node.props.children]
        .flat(5)
        .filter((child) => child && typeof child === "object" && child.props)
        .flatMap((child) => nodes(child)),
    ];
  }
  const by = (predicate: (node: Element) => boolean) => nodes().find(predicate);
  const button = (label: string) => by((node) => node.props.label === label)!;
  async function settle() {
    for (let index = 0; index < 3; index++) {
      await new Promise(setImmediate);
      render();
      // Model iOS's asynchronous native completion after consent becomes hidden.
      by(
        (node) =>
          node.type === "Modal" && node.props.visible === false && node.props.onDismiss,
      )?.props.onDismiss();
      render();
    }
  }
  return {
    render,
    settle,
    completeProgress() {
      if (
        by((node) => node.type === "AnalysisProcessing")?.props.state?.phase ===
        "finishing"
      ) {
        progressClock.advance(
          analysisFinishDuration(
            by((node) => node.type === "AnalysisProcessing")!.props.state.percent,
          ),
        );
        render();
      }
      const progress = by((node) => node.type === "AnalysisProcessing");
      assert.equal(
        progress?.props.state.phase,
        "complete",
        "valid feedback presents 100 before the reveal",
      );
      assert.equal(progress?.props.state.percent, 100);
      progress!.props.onPresented(progress!.props.state.ticket);
      progressClock.advance(ANALYSIS_COMPLETE_HOLD_MS);
      render();
    },
    button,
    beforeReplace,
    updates,
    node: (type: string) => by((node) => node.type === type),
    action: (label: string) =>
      label === "Close analysis"
        ? headerOptions.headerLeft()
        : by((node) => node.props.accessibilityLabel === label)!,
    modal: (title: string) =>
      by(
        (node) =>
          node.type === "Modal" &&
          nodes(node).some(
            (child) =>
              child.props.accessibilityRole === "header" &&
              child.props.children === title,
          ),
      )!,
    unmount: () => {
      disposed = true;
      slots.forEach((slot) => slot?.cleanup?.());
    },
    ready: () => {
      player.status = "readyToPlay";
      listeners.statusChange?.({ status: "readyToPlay" });
      render();
    },
    focus: (value: boolean) => {
      focused = value;
      render();
    },
    account: (userId: string | null, revision: number) => {
      account = { userId, revision };
      render();
    },
    picking: (value: boolean) => {
      props.picking = value;
      render();
    },
    text: (value: string) => by((node) => node.props.children === value),
    appState: (state: string) => {
      appListener?.(state);
      render();
    },
    calls,
    discoveries: () => discoveries,
    forms: () => forms,
    alert: () =>
      by(
        (node) =>
          node.props.accessibilityRole === "alert" &&
          node.props.children ===
            analysisCopy.analysisCoachStatus(ambiguousMessage, locale),
      ),
    saveFails: (value: boolean) => {
      failSave = value;
    },
    requests: () => requests,
    closed: () => closed,
    async analyze() {
      render();
      await settle();
      by((node) => node.type === "ShotFeedback")!.props.onRefreshFeedback();
      render();
      await settle();
      button(
        analysisCopy.analysisCoachText("Send video & analyze", locale),
      ).props.onPress();
      await settle();
    },
  };
}

test("target_ambiguous response retains playback and native back with localized recovery", async () => {
  let failure: unknown;
  try {
    await readServiceResponse({
      ok: false,
      json: async () => ({
        error: { code: "target_ambiguous", message: "Server diagnostic differs" },
      }),
    });
  } catch (error) {
    failure = error;
  }
  for (const locale of ["en", "es"] as const) {
    const view = reviewHarness(failure, locale);
    await view.analyze();
    assert.ok(
      view.alert(),
      "authored canonical copy is localized independently of diagnostics",
    );
    assert.equal(
      view.button(analysisCopy.analysisCoachText("Retry analysis", locale)),
      undefined,
    );
    assert.equal(view.node("ShotPoseOverlay"), undefined);
    assert.equal(view.node("ShotFeedback")!.props.review, null);
    assert.equal(view.node("ShotFeedback")!.props.refreshFeedbackDisabled, true);
    view.node("ShotFeedback")!.props.onRefreshFeedback();
    await view.settle();
    assert.equal(view.requests(), 1, "other retry entry points cannot resend this clip");
    assert.ok(view.node("VideoView"), "playback is retained");
    assert.equal(view.closed(), 0);
    const updateCount = view.updates.length;
    assert.equal(
      view.button(analysisCopy.analysisCoachText("Replace video", locale)),
      undefined,
    );
    view.action("Close analysis").props.onPress();
    await view.settle();
    assert.equal(
      view.updates.length,
      updateCount,
      "native back reuses the already durable unchanged report",
    );
    assert.equal(view.closed(), 1);
    assert.equal(view.updates.at(-1).pose, null);
    assert.equal(view.updates.at(-1).technique, null);
  }
});

test("native back save failure keeps the clip and requires existing save/discard recovery", async () => {
  const view = reviewHarness(new ServiceError("ambiguous", "target_ambiguous"));
  view.saveFails(true);
  await view.analyze();
  view.action("Close analysis").props.onPress();
  await view.settle();
  assert.equal(view.node("ReplacementActions"), undefined);
  assert.equal(view.modal("Replay not saved").props.visible, true);
  assert.equal(view.closed(), 0);
  assert.ok(view.node("VideoView"));
  assert.equal(await view.beforeReplace.current!(), false);
  assert.ok(view.button("Retry save and close"));
  assert.ok(view.button("Discard replay"));
});

test("ordinary service failures retain retry even when their message mentions ambiguity", async () => {
  const view = reviewHarness(new ServiceError(ambiguousMessage, "unavailable"));
  await view.analyze();
  assert.ok(view.button("Retry technique review"));
  assert.equal(view.button("Replace video"), undefined);
  assert.equal(view.node("ShotFeedback")!.props.refreshFeedbackDisabled, false);
});

test("results omit removed tools and native back flushes the report", async () => {
  const view = reviewHarness(new ServiceError("ambiguous", "target_ambiguous"));
  await view.analyze();
  for (const component of [
    "ShotTechnique",
    "ReplayTakeaway",
    "ShotSpeed",
    "ShotPracticeOptions",
    "ShotEvidence",
    "Disclosure",
  ])
    assert.equal(view.node(component), undefined, component);
  for (const label of ["Replace video", "Track again", "Save replay", "Restart"])
    assert.equal(view.button(label), undefined, label);
  view.action("Close analysis").props.onPress();
  await view.settle();
  assert.equal(view.closed(), 1);
  assert.equal(view.updates.at(-1).technique, null);
});

// Synthetic, validator-compatible results. These never touch an owner recording/service.
const automaticPose = {
  width: 1920,
  height: 1080,
  durationSeconds: 2,
  sampleFps: 1,
  frames: [
    {
      timestampSeconds: 0,
      joints: Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 })),
    },
  ],
};
const automaticTechnique = {
  source: "gemini",
  subjective: true,
  label: "AI coaching estimate",
  score: 75,
  confidence: "medium",
  shotStyle: "instep",
  summary: "Synthetic observed shot.",
  limitations: "Synthetic test evidence.",
  categories: ["body_control", "striking_action", "follow_through"].map((id) => ({
    id,
    score: 75,
    reason: "Synthetic observation.",
    timestampSeconds: 1,
  })),
  improvement: { text: "Synthetic next-shot feedback.", timestampSeconds: 1 },
  durationSeconds: 2,
  sampledFrames: 8,
  pose: automaticPose,
};

function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const transferTitle = "Send this video for analysis?";

test("new clips wait for playback readiness and foreground before automatically requesting approval once", async () => {
  const view = reviewHarness(undefined, "en", {
    saved: false,
    ready: false,
    focused: false,
  });
  view.render();
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, false);
  view.ready();
  assert.equal(view.modal(transferTitle).props.visible, false);
  view.picking(true);
  view.focus(true);
  assert.equal(view.modal(transferTitle).props.visible, false);
  view.picking(false);
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, true);
  assert.equal(
    view.discoveries(),
    1,
    "health metadata names the provider before approval",
  );
  assert.equal(view.requests(), 0);
  await view.settle();
  assert.ok(view.updates.length > 0, "local autosave completed without re-arming intent");
  view.button("Keep video local").props.onPress();
  await view.settle();
  view.focus(false);
  view.focus(true);
  view.ready();
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, false);
  assert.equal(view.discoveries(), 1);
  assert.ok(view.button("Analyze shot"), "declining leaves explicit opt-in available");
  view.unmount();
});

test("approval produces actual technique feedback once; rerender/refocus never retransmits", async () => {
  const review = pending<unknown>();
  const view = reviewHarness(undefined, "en", {
    saved: false,
    preparation: "ready",
    request: async () => review.promise,
  });
  view.render();
  await view.settle();
  const approve = view.button("Send video & analyze").props.onPress;
  approve();
  approve();
  await view.settle();
  assert.deepEqual(
    view.calls,
    ["shot-review"],
    "repeated approval is consumed before awaiting",
  );
  assert.equal(view.node("AnalysisProcessing")!.props.state.phase, "processing");
  assert.equal(view.node("ShotFeedback")!.props.busy, true);
  review.resolve(automaticTechnique);
  await view.settle();
  assert.equal(
    view.node("ShotFeedback")!.props.review.improvement.text,
    automaticTechnique.improvement.text,
  );
  assert.equal(view.node("ShotFeedback")!.props.unavailable, false);
  assert.equal(view.node("ShotPoseOverlay"), undefined, "body tracking stays internal");
  view.render();
  view.focus(false);
  view.focus(true);
  view.ready();
  await view.settle();
  assert.deepEqual(view.calls, ["shot-review"]);
  assert.equal(view.modal(transferTitle).props.visible, false);
  view.unmount();
});

test("existing saved reports never request automatic sharing or rerun on readiness/refocus", async () => {
  const view = reviewHarness(undefined, "en", { saved: true });
  view.render();
  await view.settle();
  view.ready();
  view.focus(false);
  view.focus(true);
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, false);
  assert.equal(view.discoveries(), 0);
  assert.equal(view.requests(), 0);
  view.unmount();
});

test("capable service waits for local player choice and a fresh transfer approval", async () => {
  const view = reviewHarness(undefined, "en", {
    saved: false,
    targetAvailable: true,
    request: async () => automaticPose,
  });
  view.render();
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, false);
  assert.equal(view.node("ShotTargetSelection")!.props.editing, true);
  assert.equal(view.forms(), 0, "no upload is prepared before choosing a player");
  assert.equal(view.requests(), 0);
  assert.equal(
    view.button("Analyze shot"),
    undefined,
    "player choice owns the next action",
  );
  view.node("ShotTargetSelection")!.props.onConfirm();
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, true);
  assert.equal(
    view.requests(),
    0,
    "player choice itself does not grant upload permission",
  );
  view.button("Send video & analyze").props.onPress();
  await view.settle();
  assert.equal(view.forms(), 1);
  assert.deepEqual(view.calls, ["pose"]);
  view.unmount();
});

test("unavailable technique is explicit after body tracking succeeds, without fabricated feedback", async () => {
  for (const preparation of [
    "service_unavailable",
    "connection_required",
    "restore_failed",
  ]) {
    const view = reviewHarness(undefined, "en", {
      saved: false,
      preparation,
      request: async () => automaticPose,
    });
    view.render();
    await view.settle();
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    assert.deepEqual(view.calls, ["pose"]);
    assert.equal(view.node("ShotFeedback")!.props.review, null);
    assert.ok(view.button("Retry technique review"));
    assert.equal(view.node("ShotFeedback")!.props.unavailable, true);
    assert.equal(view.node("ShotPoseOverlay"), undefined, "tracking stays internal");
    assert.ok(view.updates.at(-1).pose, "tracking remains durably available");
    assert.ok(view.button("Retry technique review"));
    assert.equal(view.text("Body tracking ready"), undefined);
    view.focus(false);
    view.focus(true);
    await view.settle();
    assert.equal(view.modal(transferTitle).props.visible, false);
    assert.deepEqual(view.calls, ["pose"]);
    view.unmount();
  }
});

test("disabled service and invalid playback retain explicit recovery without retry loops", async () => {
  const invalid = reviewHarness(undefined, "en", {
    saved: false,
    metadataIssue: "Invalid video metadata",
  });
  invalid.render();
  await invalid.settle();
  assert.equal(invalid.modal(transferTitle).props.visible, false);
  assert.equal(invalid.discoveries(), 0);
  invalid.unmount();
  const view = reviewHarness(undefined, "en", {
    saved: false,
    discover: async () => ({ jointViewAvailable: false }),
  });
  view.render();
  await view.settle();
  view.button("Send video & analyze").props.onPress();
  await view.settle();
  assert.equal(view.requests(), 0);
  assert.equal(view.forms(), 0);
  assert.ok(view.button("Retry analysis"));
  assert.equal(view.node("ShotFeedback")!.props.unavailable, true);
  view.focus(false);
  view.focus(true);
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, false);
  assert.equal(view.discoveries(), 1);
  view.unmount();
});

test("interrupted preflight and unmounted clip cannot dispatch stale uploads; replacement gets its own approval", async () => {
  const staleDiscovery = pending<any>();
  const old = reviewHarness(undefined, "en", {
    saved: false,
    discover: () => staleDiscovery.promise,
  });
  old.render();
  await old.settle();
  assert.equal(old.discoveries(), 1);
  assert.equal(old.modal(transferTitle).props.visible, false);
  old.focus(false);
  await old.settle();
  old.focus(true);
  assert.equal(old.modal(transferTitle).props.visible, false);
  old.button("Retry analysis").props.onPress();
  await old.settle();
  assert.equal(old.discoveries(), 2);
  old.unmount();
  const replacement = reviewHarness(undefined, "en", { saved: false });
  replacement.render();
  await replacement.settle();
  staleDiscovery.resolve({ base: "https://analysis.example", jointViewAvailable: true });
  await old.settle();
  assert.equal(old.requests(), 0);
  assert.equal(old.forms(), 0);
  assert.equal(replacement.modal(transferTitle).props.visible, true);
  assert.equal(replacement.discoveries(), 1);
  replacement.unmount();
});

test("cancelling an active automatic review consumes its attempt and fences late feedback", async () => {
  const review = pending<unknown>();
  const view = reviewHarness(undefined, "en", {
    saved: false,
    preparation: "ready",
    request: () => review.promise,
  });
  view.render();
  await view.settle();
  view.button("Send video & analyze").props.onPress();
  await view.settle();
  view.action("Cancel analysis").props.onPress();
  await view.settle();
  review.resolve(automaticTechnique);
  await view.settle();
  assert.equal(view.node("ShotFeedback")!.props.review, null);
  assert.equal(view.node("ShotFeedback")!.props.unavailable, true);
  assert.ok(view.button("Retry analysis"));
  assert.equal(view.modal(transferTitle).props.visible, false);
  assert.deepEqual(view.calls, ["shot-review"]);
  view.unmount();
});

test("background readiness waits for foreground; backgrounding pending approval consumes it", async () => {
  const view = reviewHarness(undefined, "en", { saved: false, foreground: false });
  view.render();
  await view.settle();
  view.ready();
  assert.equal(view.modal(transferTitle).props.visible, false);
  view.appState("active");
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, true);
  const staleApproval = view.button("Send video & analyze").props.onPress;
  view.appState("inactive");
  staleApproval();
  await view.settle();
  assert.equal(view.discoveries(), 1);
  view.appState("active");
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, false);
  assert.equal(view.discoveries(), 1);
  view.unmount();
});

test("blur, picker and background revoke approved work at every async boundary before the next upload", async () => {
  for (const interruption of ["blur", "picker", "background"]) {
    for (const stage of ["preflight", "discovery", "form", "preparation", "review"]) {
      const delayed = pending<any>();
      let discoveryCalls = 0;
      let activeSignal: AbortSignal | undefined;
      const view = reviewHarness(undefined, "en", {
        saved: false,
        preparation: "ready",
        discover: ["preflight", "discovery"].includes(stage)
          ? () => {
              discoveryCalls++;
              return stage === "preflight" || discoveryCalls > 1
                ? delayed.promise
                : Promise.resolve({
                    base: "https://analysis.example",
                    jointViewAvailable: true,
                    shotReviewAvailable: true,
                    shotReviewProvider: "gemini",
                  });
            }
          : undefined,
        form: stage === "form" ? () => delayed.promise : undefined,
        prepare: stage === "preparation" ? () => delayed.promise : undefined,
        request: (_route, signal) => {
          activeSignal = signal;
          return delayed.promise;
        },
      });
      view.render();
      await view.settle();
      if (stage !== "preflight") view.button("Send video & analyze").props.onPress();
      await view.settle();
      if (interruption === "blur") view.focus(false);
      if (interruption === "picker") view.picking(true);
      if (interruption === "background") view.appState("background");
      await view.settle();
      delayed.resolve(
        ["discovery", "preflight"].includes(stage)
          ? {
              base: "https://analysis.example",
              jointViewAvailable: true,
              shotReviewAvailable: true,
              shotReviewProvider: "gemini",
            }
          : stage === "preparation"
            ? { status: "ready", service: {} }
            : stage === "review"
              ? automaticTechnique
              : {},
      );
      await view.settle();
      assert.equal(
        view.requests(),
        stage === "review" ? 1 : 0,
        `${stage}/${interruption} sends no next upload`,
      );
      if (["discovery", "preflight"].includes(stage)) {
        assert.equal(view.forms(), 0);
        assert.equal(
          view.node("ShotTargetSelection"),
          undefined,
          "late discovery cannot open player choice",
        );
      }
      if (stage === "review") assert.equal(activeSignal?.aborted, true);
      assert.equal(view.node("ShotFeedback")!.props.review, null);
      assert.equal(view.node("ShotPoseOverlay"), undefined);
      view.focus(true);
      view.picking(false);
      view.appState("active");
      await view.settle();
      assert.equal(view.modal(transferTitle).props.visible, false);
      assert.equal(
        view.discoveries(),
        stage === "preflight" ? 1 : 2,
        "returning never retries automatically",
      );
      assert.ok(view.button("Retry analysis"));
      view.unmount();
    }
  }
});

test("the single transfer disclosure names only the selected OpenAI or Gemini provider before any media upload", async () => {
  for (const locale of ["en", "es"] as const) {
    for (const provider of ["openai", "gemini"] as const) {
      const view = reviewHarness(undefined, locale, {
        saved: false,
        service: { shotReviewProvider: provider },
      });
      view.render();
      await view.settle();
      assert.equal(
        view.modal(analysisCopy.analysisCoachText(transferTitle, locale)).props.visible,
        true,
      );
      assert.ok(
        view.text(
          analysisCopy.analysisCoachFormat(
            "Up to 40 reduced-size frames and timestamps go to {0} for technique feedback. No audio goes to {0}.",
            locale,
            provider === "openai" ? "OpenAI" : "Google Gemini",
          ),
        ),
      );
      assert.equal(view.forms(), 0);
      assert.equal(view.requests(), 0);
      view
        .button(analysisCopy.analysisCoachText("Keep video local", locale))
        .props.onPress();
      await view.settle();
      assert.equal(view.requests(), 0);
      view.unmount();
    }
  }
});

test("body-only and unnamed provider connections never prepare or dispatch technique feedback", async () => {
  for (const capability of [
    { shotReviewAvailable: false, shotReviewProvider: null },
    { shotReviewAvailable: true, shotReviewProvider: null },
    { shotReviewAvailable: true, shotReviewProvider: "unknown" },
  ]) {
    const view = reviewHarness(undefined, "en", {
      saved: false,
      service: capability,
      prepare: async () => {
        throw Error("unknown provider must not read auth");
      },
      request: async () => automaticPose,
    });
    view.render();
    await view.settle();
    assert.ok(view.text("AI technique feedback is unavailable on this connection."));
    assert.equal(view.forms(), 0);
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    assert.deepEqual(view.calls, ["pose"]);
    assert.equal(view.node("ShotFeedback")!.props.review, null);
    assert.ok(view.button("Retry technique review"));
    view.unmount();
  }
});

test("provider, endpoint and capability changes revoke previous approval before form preparation", async () => {
  const initial = {
    base: "https://analysis.example",
    jointViewAvailable: true,
    shotReviewAvailable: true,
    shotReviewProvider: "gemini",
  };
  for (const changed of [
    { ...initial, shotReviewProvider: "openai" },
    { ...initial, base: "https://other-analysis.example" },
    { ...initial, shotReviewAvailable: false, shotReviewProvider: null },
  ]) {
    let current: Record<string, unknown> = initial;
    const view = reviewHarness(undefined, "en", {
      saved: false,
      preparation: "ready",
      discover: async () => current,
      request: async (route) =>
        route === "pose"
          ? automaticPose
          : { ...automaticTechnique, source: changed.shotReviewProvider },
    });
    view.render();
    await view.settle();
    const staleApproval = view.button("Send video & analyze").props.onPress;
    current = changed;
    staleApproval();
    await view.settle();
    assert.equal(
      view.modal(transferTitle).props.visible,
      true,
      "changed destination needs fresh disclosure",
    );
    assert.equal(view.forms(), 0);
    assert.equal(view.requests(), 0);
    staleApproval();
    await view.settle();
    assert.equal(
      view.forms(),
      0,
      "old disclosure callback cannot approve the new provider",
    );
    assert.equal(view.modal(transferTitle).props.visible, true);
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    assert.equal(view.forms(), 1);
    assert.deepEqual(view.calls, [changed.shotReviewAvailable ? "shot-review" : "pose"]);
    assert.equal(view.modal(transferTitle).props.visible, false);
    view.unmount();
  }
});

test("a technique result from a different provider is rejected while approved body tracking remains available", async () => {
  const view = reviewHarness(undefined, "en", {
    saved: false,
    service: { shotReviewProvider: "openai" },
    preparation: "ready",
    request: async (route) => (route === "pose" ? automaticPose : automaticTechnique),
  });
  view.render();
  await view.settle();
  view.button("Send video & analyze").props.onPress();
  await view.settle();
  assert.deepEqual(view.calls, ["shot-review", "pose"]);
  assert.equal(view.node("ShotFeedback")!.props.review, null);
  assert.ok(view.text("The feedback provider changed. Review sharing and try again."));
  assert.equal(view.node("ShotFeedback")!.props.unavailable, true);
  assert.equal(view.node("ShotPoseOverlay"), undefined, "body tracking stays internal");
  view.unmount();
});

test("changing the chosen player invalidates an outstanding source/provider disclosure", async () => {
  const view = reviewHarness(undefined, "en", { saved: false, targetAvailable: true });
  view.render();
  await view.settle();
  view.node("ShotTargetSelection")!.props.onConfirm();
  await view.settle();
  assert.equal(view.modal(transferTitle).props.visible, true);
  const staleApproval = view.button("Send video & analyze").props.onPress;
  view.node("ShotTargetSelection")!.props.onClear();
  view.render();
  staleApproval();
  await view.settle();
  assert.equal(view.forms(), 0);
  assert.equal(view.requests(), 0);
  assert.equal(view.modal(transferTitle).props.visible, false);
  view.unmount();
});

test("valid AI feedback and score stay visible while optional body tracking runs or fails", async () => {
  const tracking = pending<unknown>();
  const view = reviewHarness(undefined, "en", {
    saved: false,
    preparation: "ready",
    request: async (route) =>
      route === "shot-review"
        ? { ...automaticTechnique, pose: null }
        : tracking.promise.then(() => {
            throw Error("Synthetic optional tracking failure");
          }),
  });
  view.render();
  await view.settle();
  view.button("Send video & analyze").props.onPress();
  await view.settle();
  assert.deepEqual(view.calls, ["shot-review", "pose"]);
  assert.equal(view.node("ShotFeedback")!.props.review.score, 75);
  view.completeProgress();
  assert.equal(view.node("TechniqueScoreReveal")!.props.score, 75);
  assert.equal(
    view.node("ShotFeedback")!.props.review.summary,
    automaticTechnique.summary,
  );
  assert.equal(view.node("ShotFeedback")!.props.busy, false);
  assert.equal(view.node("ShotFeedback")!.props.unavailable, false);
  assert.equal(
    view.text("Reviewing your shot…"),
    undefined,
    "optional tracking does not keep AI feedback loading",
  );
  tracking.resolve(null);
  await view.settle();
  assert.equal(view.node("ShotFeedback")!.props.review.score, 75);
  assert.equal(view.node("ShotFeedback")!.props.busy, false);
  assert.equal(view.node("ShotFeedback")!.props.unavailable, false);
  assert.equal(view.text("Synthetic optional tracking failure"), undefined);
  assert.equal(view.button("Retry analysis"), undefined);
  assert.equal(view.button("Analyze shot"), undefined);
  assert.equal(
    view.text("Analysis is optional. Review sharing before sending."),
    undefined,
  );
  assert.equal(view.updates.at(-1).technique.score, 75);
  view.unmount();
});

test("fresh verified scores reveal once, including zero; completion/refocus never replay them", async () => {
  for (const score of [0, 75, 100]) {
    const review = {
      ...automaticTechnique,
      score,
      categories: automaticTechnique.categories.map((category) => ({
        ...category,
        score,
      })),
    };
    const view = reviewHarness(undefined, "en", {
      saved: false,
      preparation: "ready",
      request: async () => review,
    });
    view.render();
    await view.settle();
    assert.equal(
      view.node("TechniqueScoreReveal"),
      undefined,
      "no reveal before approval/result",
    );
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    view.completeProgress();
    const reveal = view.node("TechniqueScoreReveal")!;
    assert.equal(reveal.props.score, score);
    assert.equal(view.node("ShotFeedback")!.props.review.score, score);
    reveal.props.onComplete();
    view.render();
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    reveal.props.onComplete();
    view.focus(false);
    view.focus(true);
    await view.settle();
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    assert.deepEqual(view.calls, ["shot-review"]);
    view.unmount();
  }
});

test("opening a saved report never reveals its persisted score", async () => {
  const view = reviewHarness(undefined, "en", { saved: true });
  view.render();
  await view.settle();
  assert.equal(view.node("ShotFeedback")!.props.review.score, 70);
  assert.equal(view.node("TechniqueScoreReveal"), undefined);
  view.ready();
  view.focus(false);
  view.focus(true);
  await view.settle();
  assert.equal(view.node("TechniqueScoreReveal"), undefined);
  assert.deepEqual(view.calls, []);
  view.unmount();
});

test("unscored, invalid, wrong-provider and failed AI reviews never reveal ordinary tracking", async () => {
  const unscored = {
    ...automaticTechnique,
    score: null,
    confidence: "low",
    categories: automaticTechnique.categories.map((category) => ({
      ...category,
      score: null,
    })),
    improvement: null,
  };
  for (const result of [
    unscored,
    { ...automaticTechnique, score: 99 },
    { ...automaticTechnique, source: "openai" },
    new Error("AI failed"),
  ]) {
    const view = reviewHarness(undefined, "en", {
      saved: false,
      preparation: "ready",
      request: async (route) => {
        if (route === "pose") return automaticPose;
        if (result instanceof Error) throw result;
        return result;
      },
    });
    view.render();
    await view.settle();
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    view.unmount();
  }
});

test("background, blur and picker dismiss a valid reveal without hiding accepted feedback or replaying it", async () => {
  for (const interruption of ["background", "blur", "picker"] as const) {
    const tracking = pending<unknown>();
    const view = reviewHarness(undefined, "en", {
      saved: false,
      preparation: "ready",
      request: async (route) =>
        route === "shot-review"
          ? { ...automaticTechnique, pose: null }
          : tracking.promise,
    });
    view.render();
    await view.settle();
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    view.completeProgress();
    assert.equal(view.node("TechniqueScoreReveal")!.props.score, 75);
    if (interruption === "background") view.appState("background");
    if (interruption === "blur") view.focus(false);
    if (interruption === "picker") view.picking(true);
    await view.settle();
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    tracking.resolve(automaticPose);
    if (interruption === "background") view.appState("active");
    if (interruption === "blur") view.focus(true);
    if (interruption === "picker") view.picking(false);
    await view.settle();
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    assert.equal(view.node("ShotFeedback")!.props.review.score, 75);
    assert.equal(view.node("ShotFeedback")!.props.unavailable, false);
    assert.equal(view.node("ShotTechnique"), undefined);
    view.unmount();
  }
});

test("late AI callbacks cannot reveal after cancellation, clip disposal or permission loss", async () => {
  for (const interruption of [
    "cancel",
    "unmount",
    "background",
    "blur",
    "picker",
  ] as const) {
    const review = pending<unknown>();
    const view = reviewHarness(undefined, "en", {
      saved: false,
      preparation: "ready",
      request: async () => review.promise,
    });
    view.render();
    await view.settle();
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    if (interruption === "cancel") view.action("Cancel analysis").props.onPress();
    if (interruption === "unmount") view.unmount();
    if (interruption === "background") view.appState("background");
    if (interruption === "blur") view.focus(false);
    if (interruption === "picker") view.picking(true);
    review.resolve(automaticTechnique);
    await view.settle();
    if (interruption === "background") view.appState("active");
    if (interruption === "blur") view.focus(true);
    if (interruption === "picker") view.picking(false);
    await view.settle();
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    assert.equal(view.node("ShotFeedback")!.props.review, null);
    view.unmount();
  }
});

test("account permission revision cancels pending grades and dismisses accepted reveals without replay", async () => {
  for (const accepted of [false, true]) {
    const review = pending<unknown>();
    const view = reviewHarness(undefined, "en", {
      saved: false,
      preparation: "ready",
      service: { accountRequired: true, accountUserId: "qa-player", accountRevision: 0 },
      account: { userId: "qa-player", revision: 0 },
      request: async () => (accepted ? automaticTechnique : review.promise),
    });
    view.render();
    await view.settle();
    view.button("Send video & analyze").props.onPress();
    await view.settle();
    if (accepted) view.completeProgress();
    assert.equal(Boolean(view.node("TechniqueScoreReveal")), accepted);
    view.account("qa-player", 1);
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    review.resolve(automaticTechnique);
    await view.settle();
    view.focus(false);
    view.focus(true);
    await view.settle();
    assert.equal(view.node("TechniqueScoreReveal"), undefined);
    if (!accepted) assert.equal(view.node("ShotFeedback")!.props.review, null);
    view.unmount();
  }
});
