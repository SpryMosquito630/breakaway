import test from "node:test";
import assert from "node:assert/strict";
import { nativeHookHarness, fakeClock } from "./helpers/nativeHookHarness";
import {
  createAnalysisProgressFlow,
  ANALYSIS_COMPLETE_HOLD_MS,
  analysisFinishDuration,
} from "../src/domain/analysisProgress";
import { createHostedOperationIds } from "../src/coachAi/hostedOperations";
import { createShotTransferGate } from "../src/domain/shotTransfer";
import * as shotTracking from "../src/domain/shotTracking";
import * as shotTarget from "../src/domain/shotTarget";
import * as shotDisclosure from "../src/domain/shotDisclosure";
import * as shotPose from "../src/domain/shotPose";
import * as shotTechnique from "../src/domain/shotTechnique";
import { directCoachingText } from "../src/domain/coachingFeedback";
import { techniqueLabels } from "../src/replays/evidence";
import * as metadata from "../src/domain/shotVideoMetadata";
import * as preparation from "../src/coachAi/shotReviewPreparation";
import * as copy from "../src/i18n/analysisCoachCopy";
import { ServiceError } from "../src/coachAi/serviceResponse";
import { aiAccountCopy } from "../src/i18n/aiAccount";
import { saveLatest } from "../src/replays/saveLatest";
import {
  createReplayRepository,
  type ReplayDriver,
  type SavedReplay,
} from "../src/replays/repository";

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}
const pose = {
  durationSeconds: 2,
  width: 720,
  height: 1280,
  sampleFps: 5,
  fullBodyVisible: false,
  visibleFrameFraction: 1,
  limitations: "Offline pose fixture",
  frames: [
    {
      timestampSeconds: 0,
      joints: Array.from({ length: 33 }, (_, i) =>
        [11, 13].includes(i) ? { x: 0.3, y: 0.3, visibility: 0.9 } : null,
      ),
    },
  ],
};
function review(
  score: number | null = 75,
  withPose = true,
  selection?: shotTarget.ShotTargetSelection,
) {
  const targetMetadata = selection
    ? {
        targetSelection: selection,
        targetAssociation: {
          version: 1,
          method: "conservative_geometry",
          selectionHash: "b".repeat(64),
          limitations: "Synthetic tracked fixture",
          frames: [0, 0.2, 0.4, 0.6].map((timestampSeconds) => ({
            timestampSeconds,
            status: "tracked",
            confidence: 0.9,
            box: { x: 0.1, y: 0.1, width: 0.5, height: 0.7 },
          })),
        },
        target: { sourceSha256: selection.sourceSha256, selectionHash: "b".repeat(64) },
        targetConfirmed: true,
        bodyRegions: ["head", "torso", "hips", "legs", "feet"].map((region) => ({
          region,
          observation: null,
          timestampSeconds: null,
        })),
      }
    : {};
  return {
    source: "gemini",
    subjective: true,
    label: "AI coaching estimate",
    score,
    confidence: score === null ? "low" : "medium",
    shotStyle: "instep",
    summary: "Offline accepted summary",
    limitations: "Synthetic fixture",
    durationSeconds: 2,
    sampledFrames: 5,
    improvement: null,
    categories: ["body_control", "striking_action", "follow_through"].map((id, i) => ({
      id,
      score,
      reason: `Observation ${i + 1}`,
      timestampSeconds: (i + 1) / 5,
    })),
    ...targetMetadata,
    ...(withPose ? { pose: { ...pose, ...targetMetadata } } : {}),
  };
}
function setup({
  unavailable = false,
  target = false,
  formTask,
  platform = "ios",
  autoDismiss = true,
  savedReview,
  uploadConsent,
  screenSource,
  serviceChange,
  replayStore,
}: {
  unavailable?: boolean;
  target?: boolean;
  formTask?: Promise<unknown>;
  platform?: string;
  autoDismiss?: boolean;
  savedReview?: unknown;
  uploadConsent?: "openai";
  screenSource?: string;
  serviceChange?: Record<string, unknown>;
  replayStore?: any;
} = {}) {
  const clock = fakeClock();
  let uuid = 0;
  const account = { userId: "fixture-a", revision: 1, eligible: true };
  const listeners = new Set<(state: string) => void>();
  const alerts: any[][] = [];
  let focused = true;
  const requests: Array<{
    path: string;
    signal: AbortSignal;
    task: ReturnType<typeof deferred<any>>;
    operation?: string;
  }> = [];
  const service = {
    base: "https://offline.invalid",
    jointViewAvailable: true,
    shotReviewAvailable: !unavailable,
    shotReviewProvider: uploadConsent ? "openai" : "gemini",
    accountHosted: Boolean(uploadConsent),
    accountRequired: true,
    accountUserId: account.userId,
    accountRevision: account.revision,
    targetSelectionAvailable: target,
    targetSelectionContractVersion: 1,
    bodyRegionFeedbackAvailable: true,
  };
  let discoveries = 0;
  const operationKeys: string[] = [];
  let released = 0;
  const player = {
    loop: false,
    muted: true,
    playbackRate: 1,
    duration: 2,
    currentTime: 0,
    status: "readyToPlay",
    availableVideoTracks: [{ size: { width: 720, height: 1280 } }],
    timeUpdateEventInterval: 0,
    pause() {},
    play() {},
    seekBy(t: number) {
      this.currentTime += t;
    },
    release() {
      released++;
    },
    addListener() {
      return { remove() {} };
    },
  };
  const primitive = new Proxy({}, { get: (_, name) => String(name) });
  const dependencies: Record<string, any> = {
    "react-native": {
      ...Object.fromEntries(
        ["Alert", "Pressable", "Text", "Modal", "ScrollView", "View"].map((k) => [k, k]),
      ),
      Alert: { alert: (...args: any[]) => alerts.push(args) },
      Platform: { OS: platform },
      AppState: {
        currentState: "active",
        addEventListener(_: string, run: (s: string) => void) {
          listeners.add(run);
          return { remove: () => listeners.delete(run) };
        },
      },
      StyleSheet: { create: (s: any) => s, absoluteFill: {}, hairlineWidth: 1 },
      useWindowDimensions: () => ({ width: 390, height: 844, fontScale: 1 }),
    },
    "expo-image-picker": {},
    "expo-crypto": { randomUUID: () => `fixture-operation-${++uuid}` },
    "expo-video": { createVideoPlayer: () => player, VideoView: "VideoView" },
    "@react-navigation/native": { useIsFocused: () => focused },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
    },
    "lucide-react-native": primitive,
    "../components/ui": {
      Button: "Button",
      IconButton: "IconButton",
      Page: "Page",
      useTheme: () => ({ C: primitive, s: primitive }),
    },
    "../components/usePressScale": { ScalePressable: "ScalePressable" },
    "../components/ShotUploadCard": {
      ShotUploadCard: "ShotUploadCard",
      ShotFilmingTips: "ShotFilmingTips",
    },
    "../utils/haptics": { haptic() {} },
    "../theme/typography": { systemFontFamily: "System" },
    "../i18n/LocaleProvider": { useLocale: () => ({ locale: "en" }) },
    "../i18n/analysisCoachCopy": copy,
    "../i18n/aiAccount": { aiAccountCopy },
    "../coachAi/playerAccount": { usePlayerAiAccount: () => account },
    "../coachAi/hostedOperations": {
      createHostedOperationIds: (uuid: () => string) => {
        const ids = createHostedOperationIds(uuid);
        return (clip: string, mode: "shot-review" | "pose", target?: string) => {
          if (mode === "shot-review") operationKeys.push(target ?? "unseeded");
          return ids(clip, mode, target);
        };
      },
    },
    "../replays/storage": {
      replays: replayStore ?? {
        retain: () => () => {},
        save: async () => {},
        update: async () => {},
        remove: async () => {},
      },
    },
    "../domain/shotTracking": shotTracking,
    "../domain/shotTransfer": { createShotTransferGate },
    "../domain/clipUrlOwner": {},
    "../domain/clipPlayback": {},
    "../domain/shotTarget": shotTarget,
    "../domain/shotDisclosure": shotDisclosure,
    "../domain/shotVideoMetadata": metadata,
    "../domain/shotTechnique": shotTechnique,
    "../domain/shotPose": shotPose,
    "../domain/shotSpeed": {
      emptyShotSpeed: () => ({ distance: "", start: null, end: null }),
    },
    "../domain/analysisProgress": {
      createAnalysisProgressFlow: (change: any) =>
        createAnalysisProgressFlow(change, clock),
    },
    "../hooks/useReducedMotion": { useReducedMotion: () => false },
    "../coachAi/usage": { readAIUsage: () => null },
    "../coachAi/serviceResponse": { ServiceError },
    "../coachAi/shotReviewPreparation": preparation,
    "../replays/compatibility": {
      replayMetadataIssue: () => "",
      replayPlaybackError: "Bad video",
    },
    "../replays/saveLatest": { saveLatest },
    "../coachAi/service": {
      discoverService: async () =>
        discoveries++ && serviceChange ? { ...service, ...serviceChange } : service,
      clipForm: async () => formTask ?? {},
      shotSourceHash: async () => "a".repeat(64),
      prepareShotReview: async () => ({ status: "ready", service }),
      readServiceUsage: async () => null,
      requestService: (
        _: any,
        path: string,
        _form: any,
        signal: AbortSignal,
        _json: any,
        _identity: any,
        operation?: string,
      ) => {
        const task = deferred<any>();
        requests.push({ path, signal, task, operation });
        return task.promise;
      },
      ClipValidationError: class extends Error {},
    },
  };
  for (const name of [
    "ShotTargetSelection",
    "ShotComparison",
    "ShotSharingNotice",
    "ShotReplayLibrary",
    "AnalysisPanes",
    "AIUsageLine",
    "ShotTechnique",
    "AnalysisProcessing",
    "ShotFeedback",
  ])
    dependencies[`../components/${name}`] = {
      [name]: name,
      ...(name === "ShotTargetSelection"
        ? { ShotTargetTapOverlay: "ShotTargetTapOverlay" }
        : {}),
    };
  const view = nativeHookHarness(
    screenSource ?? "src/screens/ShotAnalysis.tsx",
    "ShotReview",
    dependencies,
    { setTimeout: clock.after, clearTimeout: clock.clearAfter, AbortController },
  );
  let saved = 0;
  const closed: unknown[] = [];
  const navigationOptions: Record<string, any> = {};
  const props = {
    clip: {
      id: "replay-offline-clip-a",
      uri: "file:///synthetic-fixture.mp4",
      input: { uri: "file:///synthetic-fixture.mp4" },
      width: 720,
      height: 1280,
      duration: 2,
      saved: Boolean(savedReview),
      uploadConsent,
      ...(savedReview
        ? { report: { version: 1, pose: null, technique: savedReview } }
        : {}),
    },
    picking: false,
    beforeReplace: { current: null as (() => Promise<boolean>) | null },
    onClose(destination?: unknown) {
      closed.push(destination);
    },
    onSaved() {
      saved++;
    },
    navigation: {
      setOptions(options: Record<string, unknown>) {
        Object.assign(navigationOptions, options);
      },
    },
  };
  view.render(props);
  const node = (name: string) => view.nodes().find((n) => n.type === name);
  return {
    ...view,
    props,
    saved: () => saved,
    closed,
    closeFromHeader: () => navigationOptions.headerLeft().props.onPress(),
    alerts,
    clock,
    requests,
    operationKeys,
    account,
    player,
    node,
    progress: () =>
      node("AnalysisProcessing")?.props.state ? node("AnalysisProcessing") : undefined,
    settleGrade() {
      clock.advance(
        analysisFinishDuration(node("AnalysisProcessing")!.props.state.percent),
      );
      view.render();
    },
    background(state: string) {
      for (const run of listeners) run(state);
      view.render();
    },
    blur() {
      focused = false;
      view.render();
    },
    released: () => released,
    async approve() {
      await view.flush();
      if (node("ShotTargetSelection")?.props.editing) {
        node("ShotTargetSelection")!.props.onConfirm();
        await view.flush();
      }
      assert.equal(node("ShotSharingNotice")?.props.visible, true);
      node("ShotSharingNotice")!.props.onApprove();
      await view.flush();
      if (platform === "ios" && autoDismiss) {
        node("ShotSharingNotice")!.props.onDismiss();
        await view.flush();
      }
    },
    async retry() {
      const button = view
        .nodes()
        .find(
          (n) =>
            n.type === "Button" &&
            /Analyze shot|Retry analysis|Retry technique review/.test(n.props.label),
        );
      assert.ok(button, "retry is available");
      button.props.onPress();
      await view.flush();
      await this.approve();
    },
  };
}

test("actual ShotReview: approval → pending → valid immediate pose finishes → painted 100 → reveal → summary", async () => {
  const app = setup();
  assert.equal(
    app.requests.length,
    0,
    "sharing boundary dispatches no media before approval",
  );
  await app.approve();
  assert.equal(app.requests[0].path, "shot-review");
  assert.equal(app.progress()!.props.state.phase, "processing");
  assert.equal(
    app.nodes().filter((n) => n.type === "VideoView").length,
    0,
    "underlying player view is unmounted during processing",
  );
  app.requests[0].task.resolve({
    ...review(),
    improvement: { text: "Keep your ankle firm.", timestampSeconds: 0.6 },
  });
  await app.flush();
  app.settleGrade();
  assert.equal(app.progress()!.props.state.phase, "complete");
  assert.equal(app.progress()!.props.state.percent, 100);
  assert.equal(app.requests.length, 1, "combined pose does not trigger fallback");
  const state = app.progress()!.props.state;
  app.progress()!.props.onPresented(state.ticket);
  app.clock.advance(ANALYSIS_COMPLETE_HOLD_MS);
  app.render();
  assert.equal(
    app.progress()!.props.state.phase,
    "reveal",
    "network busy cleanup cannot invalidate accepted progress",
  );
  app.progress()!.props.onRevealComplete(state.ticket);
  app.render();
  assert.equal(app.progress(), undefined);
  assert.equal(
    app.node("AnalysisProcessing")!.props.state,
    null,
    "the native host stays mounted with visibility withdrawn",
  );
  const feedback = nativeHookHarness("src/components/ShotFeedback.tsx", "ShotFeedback", {
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      StyleSheet: { create: (styles: object) => styles },
    },
    "lucide-react-native": {
      ArrowUpRight: "ArrowUpRight",
      ArrowDownRight: "ArrowDownRight",
    },
    "../domain/shotTechnique": shotTechnique,
    "../domain/coachingFeedback": { directCoachingText },
    "../replays/evidence": { techniqueLabels },
    "../i18n/analysisCoachCopy": copy,
    "../i18n/LocaleProvider": { useLocale: () => ({ locale: "en" }) },
    "./ui": {
      Button: "Button",
      useTheme: () => ({ C: { ink: "ink", green: "green", danger: "red" }, s: {} }),
    },
  });
  assert.ok(feedback.render(app.node("ShotFeedback")!.props));
  assert.ok(feedback.nodes().every((node) => node.type !== undefined));
  assert.ok(feedback.nodes().some((node) => node.props.children === "Observation 1"));
  assert.ok(
    feedback.nodes().some((node) => node.props.children === "Keep your ankle firm."),
  );
  assert.ok(
    feedback
      .nodes()
      .some((node) => node.type === "ArrowDownRight" && node.props.color === "red"),
  );
  assert.equal(
    app.node("ShotFeedback")!.props.review.summary,
    "Offline accepted summary",
  );
  assert.equal(app.nodes().filter((n) => n.type === "VideoView").length, 1);
  app.unmount();
  assert.equal(app.clock.jobs.size, 0);
  assert.equal(app.released(), 1);
});
test("graded feedback completes without waiting for optional pose fallback", async () => {
  const app = setup();
  await app.approve();
  app.requests[0].task.resolve(review(75, false));
  await app.flush();
  assert.equal(app.requests[1].path, "pose");
  assert.equal(app.progress()!.props.state.phase, "finishing");
  app.settleGrade();
  const progress = app.progress()!;
  assert.equal(progress.props.state.phase, "complete");
  progress.props.onPresented(progress.props.state.ticket);
  app.clock.advance(ANALYSIS_COMPLETE_HOLD_MS);
  app.render();
  assert.equal(app.progress()!.props.state.phase, "reveal");
  app.progress()!.props.onRevealComplete(progress.props.state.ticket);
  app.render();
  assert.equal(app.node("ShotFeedback")!.props.review.score, 75);
  app.requests[1].task.resolve(pose);
  await app.flush();
  app.unmount();
});

test("legacy scoreless success becomes clearer-clip recovery, never100/reveal/summary or repeated paid retry", async () => {
  const app = setup();
  await app.approve();
  app.requests[0].task.resolve(review(null));
  await app.flush();
  assert.equal(app.progress(), undefined);
  assert.equal(app.node("ShotFeedback")!.props.review, null);
  assert.equal(app.node("ShotFeedback")!.props.unavailable, true);
  assert.equal(app.node("ShotFeedback")!.props.refreshFeedbackDisabled, false);
  assert.ok(
    app
      .nodes()
      .some((n) => n.type === "Button" && n.props.label === "Choose a clearer clip"),
  );
  app.node("ShotFeedback")!.props.onRefreshFeedback();
  await app.flush();
  assert.equal(app.requests.filter((r) => r.path === "shot-review").length, 1);
  const track = app.requests.find((r) => r.path === "pose");
  track?.task.resolve(pose);
  await app.flush();
  app.unmount();
});

test("actual ShotReview: AI failure or unavailable review can finish ordinary tracking without 100 or a reveal", async () => {
  for (const unavailable of [false, true]) {
    const app = setup({ unavailable });
    await app.approve();
    if (!unavailable) {
      app.requests[0].task.reject(new Error("Offline AI failure"));
      await app.flush();
    }
    const track = app.requests.find((r) => r.path === "pose")!;
    assert.ok(track);
    assert.equal(app.progress(), undefined);
    track.task.resolve(pose);
    await app.flush();
    assert.equal(app.progress(), undefined);
    assert.equal(app.node("ShotFeedback")!.props.review, null);
    app.unmount();
  }
});
test("actual ShotReview fences late response, errors and finalizers after cancel and a newer approved run", async () => {
  const app = setup();
  await app.approve();
  const old = app.requests[0];
  app.progress()!.props.onCancel();
  app.render();
  await app.retry();
  const current = app.progress()!.props.state.ticket;
  old.task.reject(new Error("Late old failure"));
  await app.flush();
  assert.equal(app.progress()!.props.state.ticket, current);
  assert.equal(
    app.node("ShotFeedback")!.props.busy,
    true,
    "old finally cannot clear the newer busy state",
  );
  app.requests[1].task.resolve(review());
  await app.flush();
  app.settleGrade();
  assert.equal(app.progress()!.props.state.phase, "complete");
  app.unmount();
});
test("actual ShotReview cancels pending and completed presentation on account, background, blur, target clear and unmount", async () => {
  for (const stop of ["account", "background", "blur", "target", "unmount"]) {
    for (const completed of [false, true]) {
      const app = setup({ target: stop === "target" });
      await app.approve();
      if (completed) {
        app.requests[0].task.resolve(
          review(
            75,
            true,
            stop === "target"
              ? app.node("ShotTargetSelection")!.props.selection
              : undefined,
          ),
        );
        await app.flush();
        const p = app.progress()!;
        p.props.onPresented(p.props.state.ticket);
      }
      if (stop === "account") {
        app.account.userId = "fixture-b";
        app.account.revision++;
        app.render();
      }
      if (stop === "background") app.background("background");
      if (stop === "blur") app.blur();
      if (stop === "target") {
        app.node("ShotTargetSelection")!.props.onClear();
        app.render();
      }
      if (stop === "unmount") app.unmount();
      if (!completed) app.requests[0].task.resolve(review());
      await app.flush();
      app.clock.advance(10000);
      if (stop !== "unmount") {
        app.render();
        assert.equal(app.progress(), undefined, `${stop} cannot reveal an old run`);
        app.unmount();
      }
      assert.equal(app.clock.jobs.size, 0);
    }
  }
});

test("actual clip replacement disposes the old processing owner and ignores its eventual result", async () => {
  const old = setup();
  await old.approve();
  const oldResponse = old.requests[0];
  old.unmount();
  const next = setup();
  await next.approve();
  const ticket = next.progress()!.props.state.ticket;
  oldResponse.task.resolve(review());
  await old.flush();
  assert.equal(next.progress()!.props.state.ticket, ticket);
  assert.equal(next.progress()!.props.state.phase, "processing");
  assert.equal(next.node("ShotFeedback")!.props.review, null);
  next.requests[0].task.resolve(review());
  await next.flush();
  next.settleGrade();
  assert.equal(next.progress()!.props.state.phase, "complete");
  next.unmount();
});

test("actual request timeout never reaches 100 and cannot accept a late valid report", async () => {
  const app = setup();
  await app.approve();
  app.clock.advance(100000);
  await app.flush();
  assert.equal(app.progress(), undefined);
  assert.equal(app.node("ShotFeedback")!.props.busy, false);
  app.requests[0].task.resolve(review());
  await app.flush();
  assert.equal(app.node("ShotFeedback")!.props.review, null);
  assert.equal(app.progress(), undefined);
  await app.retry();
  assert.equal(app.progress()!.props.state.phase, "processing");
  app.unmount();
});

test("optional tracking ambiguity preserves independently accepted AI feedback", async () => {
  const app = setup();
  await app.approve();
  app.requests[0].task.resolve(review(75, false));
  await app.flush();
  app.settleGrade();
  assert.equal(app.progress()!.props.state.phase, "complete");
  app.requests[1].task.reject(
    new ServiceError("Ambiguous offline target", "target_ambiguous"),
  );
  await app.flush();
  app.clock.advance(10000);
  app.render();
  assert.equal(app.progress()!.props.state.phase, "complete");
  assert.equal(app.node("ShotFeedback")!.props.review.score, 75);
  assert.equal(app.node("ShotFeedback")!.props.refreshFeedbackDisabled, false);
  app.unmount();
});

test("an account change during local video preparation stops progress and clears busy before any paid request", async () => {
  const form = deferred<unknown>();
  const app = setup({ formTask: form.promise });
  await app.approve();
  assert.equal(app.requests.length, 0);
  assert.equal(app.progress()!.props.state.phase, "processing");
  app.account.userId = "fixture-b";
  app.account.revision++;
  app.render();
  await app.flush();
  assert.equal(app.progress(), undefined);
  assert.equal(app.node("ShotFeedback")!.props.busy, false);
  form.resolve({});
  await app.flush();
  assert.equal(
    app.requests.length,
    0,
    "old preparation cannot dispatch under a new account",
  );
  assert.equal(app.node("ShotFeedback")!.props.busy, false);
  await app.retry();
  assert.equal(app.progress()!.props.state.phase, "processing");
  app.unmount();
});

test("iOS starts the approved operation only after that consent presentation actually dismisses", async () => {
  const app = setup({ autoDismiss: false });
  await app.approve();
  const dismissed = app.node("ShotSharingNotice")!.props.onDismiss;
  assert.equal(app.node("ShotSharingNotice")!.props.visible, false);
  assert.equal(
    app.requests.length,
    0,
    "no upload starts while native consent is dismissing",
  );
  assert.equal(app.progress(), undefined, "a second native modal is not presented early");
  app.clock.advance(5000);
  await app.flush();
  assert.equal(app.requests.length, 0, "elapsed time is not a dismissal acknowledgement");
  dismissed();
  await app.flush();
  assert.equal(app.requests.length, 1);
  assert.equal(app.progress()!.props.state.phase, "processing");
  dismissed();
  await app.flush();
  assert.equal(app.requests.length, 1, "native dismissal is consumed once");
  app.unmount();
});

test("Android and web start immediately after approval without waiting for an unsupported dismissal event", async () => {
  for (const platform of ["android", "web"]) {
    const app = setup({ platform, autoDismiss: false });
    await app.approve();
    assert.equal(app.requests.length, 1, platform);
    assert.equal(app.progress()!.props.state.phase, "processing");
    app.node("ShotSharingNotice")!.props.onDismiss();
    await app.flush();
    assert.equal(app.requests.length, 1);
    app.unmount();
  }
});

test("cancelled, replaced and interrupted consent dismissals cannot launch stale iOS work", async () => {
  for (const stop of ["cancel", "account", "background", "blur", "target", "unmount"]) {
    const app = setup({ autoDismiss: false, target: stop === "target" });
    await app.approve();
    const oldDismissed = app.node("ShotSharingNotice")!.props.onDismiss;
    if (stop === "cancel") app.node("ShotSharingNotice")!.props.onCancel();
    if (stop === "account") {
      app.account.userId = "fixture-b";
      app.account.revision++;
      app.render();
    }
    if (stop === "background") app.background("background");
    if (stop === "blur") app.blur();
    if (stop === "target") {
      app.node("ShotTargetSelection")!.props.onClear();
      app.render();
    }
    if (stop === "unmount") app.unmount();
    oldDismissed();
    await app.flush();
    assert.equal(app.requests.length, 0, stop);
    if (stop === "cancel") {
      await app.retry();
      const freshDismissed = app.node("ShotSharingNotice")!.props.onDismiss;
      oldDismissed();
      await app.flush();
      assert.equal(
        app.requests.length,
        0,
        "an old callback cannot consume a newer approved presentation",
      );
      freshDismissed();
      await app.flush();
      assert.equal(app.requests.length, 1);
    }
    if (stop !== "unmount") app.unmount();
  }
});

test("a fast valid response, including zero, visibly finishes progress before100 and cannot skip the score reveal", async () => {
  for (const score of [0, 75]) {
    const app = setup();
    await app.approve();
    app.requests[0].task.resolve(review(score));
    await app.flush();
    let progress = app.progress()!;
    assert.equal(progress.props.state.phase, "finishing");
    assert.ok(progress.props.state.percent < 100);
    progress.props.onPresented(progress.props.state.ticket);
    app.clock.advance(analysisFinishDuration(progress.props.state.percent) - 1);
    app.render();
    assert.ok(app.progress()!.props.state.percent < 100);
    app.clock.advance(1);
    app.render();
    progress = app.progress()!;
    assert.equal(progress.props.state.phase, "complete");
    assert.equal(progress.props.state.percent, 100);
    progress.props.onPresented(progress.props.state.ticket);
    app.clock.advance(ANALYSIS_COMPLETE_HOLD_MS - 1);
    app.render();
    assert.equal(app.progress()!.props.state.phase, "complete");
    app.clock.advance(1);
    app.render();
    assert.equal(app.progress()!.props.state.phase, "reveal");
    assert.equal(app.progress()!.props.state.score, score);
    app.progress()!.props.onRevealComplete(progress.props.state.ticket);
    app.render();
    assert.equal(app.progress(), undefined);
    assert.equal(app.node("ShotFeedback")!.props.review.score, score);
    app.unmount();
  }
});

test("saved ungradable reports show clearer-clip recovery without a summary or automatic paid retry", async () => {
  const app = setup({ savedReview: review(null) });
  await app.flush();
  assert.equal(app.requests.length, 0);
  assert.equal(app.progress(), undefined);
  assert.equal(app.node("ShotFeedback")!.props.review, null);
  assert.equal(app.node("ShotFeedback")!.props.review, null);
  assert.equal(app.node("ShotFeedback")!.props.unavailable, true);
  assert.ok(app.nodes().some((n) => n.props.label === "Choose a clearer clip"));
  app.node("ShotFeedback")!.props.onRefreshFeedback();
  await app.flush();
  assert.equal(app.requests.length, 0);
  app.unmount();
});

test("missing and invalid totals never complete the analysis even when ordinary tracking succeeds", async () => {
  for (const score of [undefined, "75", 99, NaN]) {
    const app = setup();
    await app.approve();
    app.requests[0].task.resolve({ ...review(), score });
    await app.flush();
    assert.equal(app.progress(), undefined);
    assert.equal(app.node("ShotFeedback")!.props.review, null);
    assert.equal(app.node("ShotFeedback")!.props.unavailable, true);
    app.requests.find((r) => r.path === "pose")?.task.resolve(pose);
    await app.flush();
    assert.equal(app.progress(), undefined);
    assert.equal(app.node("ShotFeedback")!.props.review, null);
    app.unmount();
  }
});

test("partial low-confidence visible technique still completes into its real score and summary", async () => {
  const app = setup();
  await app.approve();
  const partial = {
    ...review(13),
    confidence: "low",
    categories: review().categories.map((c, i) => ({
      ...c,
      score: [0, 25, null][i],
      timestampSeconds: i === 2 ? null : c.timestampSeconds,
    })),
  };
  app.requests[0].task.resolve(partial);
  await app.flush();
  app.settleGrade();
  const progress = app.progress()!;
  assert.equal(progress.props.state.score, 13);
  progress.props.onPresented(progress.props.state.ticket);
  app.clock.advance(ANALYSIS_COMPLETE_HOLD_MS);
  app.render();
  assert.equal(app.progress()!.props.state.phase, "reveal");
  app.progress()!.props.onRevealComplete(progress.props.state.ticket);
  app.render();
  assert.equal(app.node("ShotFeedback")!.props.review.score, 13);
  assert.equal(app.node("ShotFeedback")!.props.review.categories[2].score, null);
  app.unmount();
});

test("an intentional regrade gets one fresh paid operation; ordinary retries keep that same new ID", async () => {
  const app = setup();
  await app.approve();
  const first = app.requests[0].operation;
  app.requests[0].task.resolve(review(null));
  await app.flush();
  const regrade = app.nodes().find((n) => n.props.label === "Try analysis again")!;
  assert.ok(regrade);
  const before = app.requests.filter((r) => r.path === "shot-review").length;
  await app.flush();
  assert.equal(
    app.requests.filter((r) => r.path === "shot-review").length,
    before,
    "no automatic paid regrade",
  );
  regrade.props.onPress();
  await app.flush();
  await app.approve();
  let reviews = app.requests.filter((r) => r.path === "shot-review");
  assert.equal(reviews.length, 2);
  assert.notEqual(reviews[1].operation, first);
  const renewed = reviews[1].operation;
  reviews[1].task.reject(new Error("Synthetic network failure"));
  await app.flush();
  app.requests
    .filter((r) => r.path === "pose")
    .at(-1)
    ?.task.resolve(pose);
  await app.flush();
  await app.retry();
  reviews = app.requests.filter((r) => r.path === "shot-review");
  assert.equal(reviews.length, 3);
  assert.equal(
    reviews[2].operation,
    renewed,
    "transport retry must retain the regrade ID",
  );
  reviews[2].task.resolve(review(0));
  await app.flush();
  app.settleGrade();
  assert.equal(app.progress()!.props.state.score, 0);
  app.unmount();
});

test("a true no-technique response stays a clearer-clip error without completed progress or automatic regrade", async () => {
  const app = setup();
  await app.approve();
  app.requests[0].task.reject(
    new ServiceError(
      "This clip could not be graded. Record one clear shot with your whole body, the ball and the follow-through visible, then try again.",
      "insufficient_evidence",
    ),
  );
  await app.flush();
  assert.equal(app.progress(), undefined);
  assert.equal(app.node("ShotFeedback")!.props.review, null);
  assert.ok(app.nodes().some((n) => n.props.label === "Choose a clearer clip"));
  assert.equal(
    app.nodes().some((n) => n.props.label === "Try analysis again"),
    false,
  );
  app.requests.find((r) => r.path === "pose")?.task.resolve(pose);
  await app.flush();
  app.unmount();
});

test("saved scored feedback missing advice refreshes only after a deliberate action and fresh sharing approval", async () => {
  for (const improvement of [
    null,
    { text: "The player was blurry at 0.600s.", timestampSeconds: 0.6 },
  ]) {
    const app = setup({ savedReview: { ...review(), improvement } });
    await app.flush();
    assert.equal(
      app.requests.length,
      0,
      "opening historical feedback never spends quota",
    );
    const feedback = app.node("ShotFeedback")!;
    assert.equal(feedback.props.review.score, 75);
    assert.equal(feedback.props.refreshFeedbackDisabled, false);
    const refresh = feedback.props.onRefreshFeedback;
    refresh();
    refresh();
    await app.flush();
    assert.equal(app.requests.length, 0, "refresh must wait for fresh sharing approval");
    assert.equal(
      app.node("ShotFeedback")!.props.review.score,
      75,
      "consent keeps the saved score available",
    );
    assert.equal(app.node("ShotFeedback")!.props.refreshFeedbackDisabled, true);
    // A stale tap after preflight still cannot create a second attempt/offer.
    refresh();
    await app.flush();
    await app.approve();
    let requests = app.requests.filter((request) => request.path === "shot-review");
    assert.equal(requests.length, 1);
    const first = requests[0].operation;
    assert.match(app.operationKeys[0], /\|attempt:1$/);
    refresh();
    await app.flush();
    assert.equal(
      app.requests.filter((request) => request.path === "shot-review").length,
      1,
    );
    requests[0].task.reject(new Error("Synthetic transient failure"));
    await app.flush();
    app.requests.find((request) => request.path === "pose")?.task.resolve(pose);
    await app.flush();
    await app.retry();
    requests = app.requests.filter((request) => request.path === "shot-review");
    assert.equal(
      requests[1].operation,
      first,
      "ordinary transport retry reuses the deliberate refresh ID",
    );
    requests[1].task.resolve({
      ...review(),
      improvement: { text: "Keep your standing knee soft.", timestampSeconds: 0.6 },
    });
    await app.flush();
    app.settleGrade();
    assert.equal(
      app.node("ShotFeedback")!.props.review.improvement.text,
      "Keep your standing knee soft.",
    );
    // A new explicit review after a successful refresh creates one further ID.
    const again = app.node("ShotFeedback")!.props.onRefreshFeedback;
    again();
    again();
    await app.flush();
    await app.approve();
    requests = app.requests.filter((request) => request.path === "shot-review");
    assert.equal(requests.length, 3);
    assert.notEqual(requests[2].operation, first);
    assert.deepEqual(
      app.operationKeys.map((key) => key.match(/\|attempt:(\d+)$/)?.[1]),
      ["1", "1", "2"],
    );
    app.unmount();
  }
});

test("feedback refresh cancels settled optional tracking and cannot run when the screen is inactive", async () => {
  const app = setup();
  await app.approve();
  const original = app.requests[0].operation;
  app.requests[0].task.resolve(review(75, false));
  await app.flush();
  const optional = app.requests.find((request) => request.path === "pose")!;
  assert.equal(optional.signal.aborted, false);
  const refresh = app.node("ShotFeedback")!.props.onRefreshFeedback;
  refresh();
  refresh();
  await app.flush();
  assert.equal(optional.signal.aborted, true);
  await app.approve();
  const fresh = app.requests.filter((request) => request.path === "shot-review");
  assert.equal(fresh.length, 2);
  assert.notEqual(fresh[1].operation, original);
  app.background("background");
  const count = app.requests.length;
  refresh();
  await app.flush();
  assert.equal(app.requests.length, count);
  assert.equal(app.node("ShotFeedback")!.props.refreshFeedbackDisabled, true);
  app.unmount();
});

test("choosing a disclosed account clip starts AI without a second confirmation", async () => {
  const app = setup({ uploadConsent: "openai" });
  await app.flush();
  assert.equal(app.node("ShotSharingNotice")!.props.visible, false);
  assert.equal(app.node("ShotTargetSelection"), undefined);
  assert.equal(app.requests.length, 1);
  assert.equal(app.requests[0].path, "shot-review");
  assert.equal(app.progress()!.props.state.phase, "processing");
  app.render();
  await app.flush();
  assert.equal(app.requests.length, 1, "rerenders never resend the selected clip");
  app.requests[0].task.resolve({ ...review(), source: "openai" });
  await app.flush();
  assert.equal(app.node("ShotFeedback")!.props.review.score, 75);
  app.unmount();
});

test("released client contract: closed target gate and optional tracking refusal retain AI feedback", async () => {
  const app = setup({ screenSource: process.env.BREAKAWAY_RELEASE19_SHOT_SCREEN });
  await app.flush();
  assert.equal(app.node("ShotTargetSelection"), undefined);
  await app.approve();
  app.requests[0].task.resolve(review(75, false));
  await app.flush();
  assert.equal(app.requests[1].path, "pose");
  app.requests[1].task.reject(
    new ServiceError("Optional body tracking unavailable", "tracking_ambiguous"),
  );
  await app.flush();
  assert.equal(app.node("ShotFeedback")!.props.review.score, 75);
  assert.equal(app.node("ShotFeedback")!.props.refreshFeedbackDisabled, false);
  app.unmount();
});

test("automatic capture upload stops on account change and ignores late feedback", async () => {
  const app = setup({ uploadConsent: "openai" });
  await app.flush();
  assert.equal(app.requests.length, 1);
  app.account.userId = "fixture-b";
  app.account.revision++;
  app.render();
  await app.flush();
  assert.equal(app.requests[0].signal.aborted, true);
  app.requests[0].task.resolve({ ...review(), source: "openai" });
  await app.flush();
  assert.equal(app.node("ShotFeedback")!.props.review, null);
  assert.equal(app.requests.length, 1);
  app.unmount();
});

test("a changed endpoint or provider requires fresh disclosure before an automatic capture upload", async () => {
  for (const serviceChange of [
    { base: "https://changed.invalid" },
    { shotReviewProvider: "gemini" },
  ]) {
    const app = setup({ uploadConsent: "openai", serviceChange });
    await app.flush();
    assert.equal(app.requests.length, 0);
    assert.equal(app.node("ShotSharingNotice")!.props.visible, true);
    app.node("ShotSharingNotice")!.props.onCancel();
    await app.flush();
    assert.equal(app.requests.length, 0);
    app.unmount();
  }
});

function replayPersistenceFixture() {
  const rows = new Map<string, SavedReplay>();
  let copies = 0;
  let failed = false;
  let copyGate: Promise<void> | undefined;
  const driver: ReplayDriver = {
    async list() {
      return [...rows.values()];
    },
    async size() {
      return 1000;
    },
    async put(record) {
      copies++;
      await copyGate;
      rows.set(record.id, structuredClone(record));
    },
    async update(record) {
      if (failed) throw new Error("Synthetic disk full");
      rows.set(record.id, structuredClone(record));
    },
    async open(id) {
      return `local:${id}`;
    },
    release() {},
    async remove(id) {
      rows.delete(id);
    },
    async clear() {
      rows.clear();
    },
  };
  return {
    repo: createReplayRepository(driver),
    reopen: () => createReplayRepository(driver),
    copies: () => copies,
    fail(value: boolean) {
      failed = value;
    },
    holdCopy(gate: Promise<void>) {
      copyGate = gate;
    },
  };
}
async function settlePersistence(app: ReturnType<typeof setup>) {
  await app.flush();
  await new Promise(setImmediate);
  await app.flush();
}

test("accepted analysis persists its clip and feedback after immediate navigation unmount", async () => {
  const storage = replayPersistenceFixture();
  const copying = deferred<void>();
  storage.holdCopy(copying.promise);
  const app = setup({
    replayStore: storage.repo,
    screenSource: process.env.BREAKAWAY_AUTOSAVE_SCREEN,
  });
  await app.approve();
  app.requests[0].task.resolve(review(75, false));
  await app.flush();
  assert.equal(app.requests[1].path, "pose", "optional tracking remains pending");
  app.unmount();
  copying.resolve();
  await new Promise(setImmediate);
  const reopened = await storage.reopen().list();
  assert.equal(reopened.length, 1);
  assert.equal(reopened[0].report?.technique?.score, 75);
  assert.equal(storage.copies(), 1, "the original clip is copied once");
  assert.equal(
    await storage.reopen().open(reopened[0].id),
    "local:replay-offline-clip-a",
  );
});

test("accepted feedback is durable before optional tracking settles and refresh replaces the same report", async () => {
  const storage = replayPersistenceFixture();
  const app = setup({ replayStore: storage.repo });
  await app.approve();
  app.requests[0].task.resolve(review(75, false));
  await settlePersistence(app);
  assert.equal((await storage.reopen().list())[0].report?.technique?.score, 75);
  assert.equal(app.requests[1].path, "pose");
  app.node("ShotFeedback")!.props.onRefreshFeedback();
  await app.flush();
  await app.approve();
  app.requests[2].task.resolve(review(50, false));
  await settlePersistence(app);
  const reports = await storage.reopen().list();
  assert.equal(reports.length, 1);
  assert.equal(reports[0].report?.technique?.score, 50);
  assert.equal(storage.copies(), 1);
  app.unmount();
});

test("failed autosave stays honest and closing retries before leaving", async () => {
  const storage = replayPersistenceFixture();
  const app = setup({ replayStore: storage.repo });
  await app.approve();
  await settlePersistence(app);
  const savedBefore = app.saved();
  storage.fail(true);
  app.requests[0].task.resolve(review());
  await settlePersistence(app);
  assert.equal(app.saved(), savedBefore, "failed feedback write never reports Saved");
  assert.equal((await storage.reopen().list())[0].report?.technique, null);
  assert.ok(
    app
      .nodes()
      .some(
        (n) =>
          n.props.children === "Could not save this replay. Free device space and retry.",
      ),
  );
  app.progress()!.props.onCancel();
  await app.flush();
  assert.ok(
    !app.nodes().some((n) => n.type === "IconButton" && n.props.label === "My reports"),
  );
  app.closeFromHeader();
  await settlePersistence(app);
  assert.equal(app.closed.length, 0);
  assert.ok(app.nodes().some((n) => n.type === "Modal" && n.props.visible));
  storage.fail(false);
  const retry = app
    .nodes()
    .find((n) => n.type === "Button" && n.props.label === "Retry save and close")!;
  retry.props.onPress();
  await settlePersistence(app);
  assert.deepEqual(app.closed, [undefined]);
  assert.equal((await storage.reopen().list())[0].report?.technique?.score, 75);
  assert.equal(storage.copies(), 1);
  app.unmount();
});

test("an account-cancelled late response never replaces the saved clip report", async () => {
  const storage = replayPersistenceFixture();
  const app = setup({ replayStore: storage.repo });
  await app.approve();
  app.account.userId = "fixture-other";
  app.account.revision++;
  app.render();
  app.requests[0].task.resolve(review());
  await settlePersistence(app);
  assert.equal((await storage.reopen().list())[0].report?.technique, null);
  assert.equal(app.node("ShotFeedback")!.props.review, null);
  app.unmount();
});

test("closing can explicitly discard after a failed autosave", async () => {
  const storage = replayPersistenceFixture();
  const app = setup({ replayStore: storage.repo });
  await app.approve();
  await settlePersistence(app);
  storage.fail(true);
  app.requests[0].task.resolve(review());
  await settlePersistence(app);
  app.progress()!.props.onCancel();
  await app.flush();
  app.closeFromHeader();
  await settlePersistence(app);
  app
    .nodes()
    .find((n) => n.type === "Button" && n.props.label === "Discard replay")!
    .props.onPress();
  const actions = app.alerts.at(-1)![2];
  actions.find((action: any) => action.text === "Discard").onPress();
  await settlePersistence(app);
  assert.deepEqual(app.closed, [undefined]);
  assert.equal((await storage.reopen().list()).length, 0);
  app.unmount();
});
