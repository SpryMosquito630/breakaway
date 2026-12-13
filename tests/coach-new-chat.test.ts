import { coachAccountAgeAllowed } from "../src/coachAi/guardianConsent";
import { guardianCoachCopy } from "../src/i18n/guardianCoach";
import { aiAccountCopy } from "../src/i18n/aiAccount";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { CoachSendFlow } from "../src/coachAi/sendFlow";
import { ChatGeneration } from "../src/coachAi/memory";
import { coachNewChatCopy } from "../src/i18n/coachNewChat";
import { coachOnlinePresentation } from "../src/i18n/coachOnlinePresentation";
import { analysisCoachText } from "../src/i18n/analysisCoachCopy";

// Exercise the actual header, hooks and reset handlers without a native renderer.
// The rest of the screen (providers, training cards and network work) is out of scope.
const source = ts.createSourceFile(
  "Coach.tsx",
  readFileSync("src/screens/Coach.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const coach = source.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "Coach",
)!;
const guard = coach.body!.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "requestNewChat",
)!;
assert.ok(guard);
const script = ts.transpileModule(
  `${source.text.slice(coach.getStart(source), guard.end).replace(/^export /, "")}
  return {
    message, turns, busy, awaitingReply, checking, connection, pairing, pairCode,
    disclosure, shareSaved, planUndo, planNotice, reconnectAvailable, mode,
    setMessage, setTurns, setBusy, setAwaitingReply, setChecking, setConnection,
    setPairing, setPairCode, setDisclosure, setShareSaved, setPlanUndo,
    setPlanNotice, setReconnectAvailable, setMode, request, flow, generation,
    activeTurn, activeQuestion, hostedRequests, savedConsent, savedChoiceScope,
    nearBottom, mounted, editMessage
  }; }`,
  { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } },
).outputText;

type Element = { props: Record<string, any>; children: Element[] };
type AlertButton = { text: string; style: string; onPress?: () => void };
function harness(
  locale: "en" | "es" = "en",
  browserChoice?: boolean,
  configuration: { remoteEnabled?: boolean; hostedAgeBlocked?: boolean } = {},
) {
  let cursor = 0;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  const alerts: { title: string; message: string; buttons: AlertButton[] }[] = [];
  const browserPrompts: string[] = [];
  const alertModule = { exports: {} as any };
  const alertScript = ts.transpileModule(readFileSync("src/utils/alerts.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function("require", "exports", "window", alertScript)(
    (name: string) => {
      assert.equal(name, "react-native");
      return {
        Platform: { OS: browserChoice === undefined ? "ios" : "web" },
        Alert: {
          alert: (title: string, message: string, buttons: AlertButton[]) =>
            alerts.push({ title, message, buttons }),
        },
      };
    },
    alertModule.exports,
    {
      confirm: (message: string) => {
        browserPrompts.push(message);
        return browserChoice;
      },
    },
  );
  let header: any;
  const navigation = { setOptions: (options: unknown) => (header = options) };
  const C = {};
  const s = {};
  let haptics = 0;
  const scope = {
    React: {
      createElement: (_type: unknown, props: object, ...children: Element[]) => ({
        props,
        children,
      }),
    },
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (next: any) => {
          slots[index] = typeof next === "function" ? next(slots[index]) : next;
        },
      ];
    },
    useRef: (initial: unknown) => (slots[cursor++] ??= { current: initial }),
    useLayoutEffect: (effect: () => void, deps: unknown[]) => {
      const index = cursor++;
      if (!slots[index] || deps.some((value, i) => value !== slots[index][i])) {
        slots[index] = deps;
        effects.push(effect);
      }
    },
    useEffect: () => {},
    useTheme: () => ({ C, s }),
    useLocale: () => ({ locale }),
    usePlayerAiAccount: () => ({
      userId: null,
      verified: false,
      revision: 0,
      eligible: true,
    }),
    aiAccountCopy,
    useApp: () => ({ data: { profile: { ageBand: "adult" } }, catalog: [] }),
    useCoachPermission: () => ({ revision: 0 }),
    useIsFocused: () => true,
    hostedCoachAccess: () => ({ allowed: !configuration.hostedAgeBlocked }),
    remoteCoachAllowed: () => true,
    COACH_REMOTE_ENABLED: configuration.remoteEnabled ?? true,
    HOSTED_COACH_REQUESTED: configuration.hostedAgeBlocked ?? false,
    CoachSendFlow,
    ChatGeneration,
    NativeAppState: { currentState: "active" },
    coachOnlinePresentation,
    guardianCoachCopy,
    coachAccountAgeAllowed,
    coachNewChatCopy,
    analysisCoachText,
    coachPresentation: (text: string) => text,
    Alert: alertModule.exports.AppAlert,
    haptic: () => haptics++,
    Text: "Text",
    View: "View",
    ScalePressable: "ScalePressable",
    SquarePen: "SquarePen",
    Settings2: "Settings2",
    styles: { headerAction: {} },
  };
  const component = new Function(...Object.keys(scope), `${script}; return Coach;`)(
    ...Object.values(scope),
  );
  const render = () => {
    cursor = 0;
    const state = component({ navigation });
    effects.splice(0).forEach((effect) => effect());
    return state;
  };
  return {
    render,
    alerts,
    browserPrompts,
    pressNewChat: () => header.headerRight().children[0].props.onPress(),
    get haptics() {
      return haptics;
    },
  };
}

const turn = { id: 1, question: "Passing?", status: "sending" };

test("empty chat clears immediately; typing a draft refreshes the installed header guard", () => {
  const view = harness();
  let state = view.render();
  view.pressNewChat();
  assert.equal(view.alerts.length, 0);
  assert.equal(view.haptics, 1);
  state.setMessage("  ");
  state = view.render();
  const epoch = state.generation.current.value;
  view.pressNewChat();
  assert.equal(view.alerts.length, 1);
  assert.equal(view.render().message, "  ");
  assert.equal(state.generation.current.value, epoch);
  assert.equal(view.haptics, 1);
});

test("a conversation without a draft requires confirmation in English and Spanish", () => {
  for (const locale of ["en", "es"] as const) {
    const view = harness(locale);
    const state = view.render();
    state.setTurns([{ ...turn, status: "complete" }]);
    view.render();
    view.pressNewChat();
    const prompt = view.alerts[0];
    const copy = coachNewChatCopy(locale);
    assert.equal(prompt.title, copy.title);
    assert.equal(prompt.message, copy.message);
    assert.deepEqual(
      prompt.buttons.map((button) => button.text),
      [copy.cancel, copy.confirm],
    );
    assert.match(
      prompt.message,
      locale === "en" ? /conversation.*unsent/ : /conversación.*sin enviar/,
    );
  }
});

test("Cancel preserves content, pending request and flow; the reply may still complete", () => {
  const view = harness();
  let state = view.render();
  const request = new AbortController();
  state.request.current = request;
  state.flow.current.queue("Passing?");
  state.activeTurn.current = 1;
  state.activeQuestion.current = "Passing?";
  state.setMessage("Unsent follow-up");
  state.setTurns([turn]);
  state.setBusy(true);
  state.setAwaitingReply(true);
  state.setChecking(true);
  state.setConnection("Connected");
  state.setShareSaved(true);
  state.setPlanNotice({ id: "1", text: "Added" });
  state.hostedRequests.current.set(1, { message: "Passing?" });
  state = view.render();
  const epoch = state.generation.current.value;
  const before = JSON.stringify(state);
  view.pressNewChat();
  const cancel = view.alerts[0].buttons[0];
  assert.equal(cancel.text, "Cancel");
  assert.equal(cancel.style, "cancel");
  cancel.onPress?.();
  const after = view.render();
  assert.equal(JSON.stringify(after), before);
  assert.equal(request.signal.aborted, false);
  assert.equal(state.generation.current.matches(epoch), true);
  assert.equal(state.flow.current.question, "Passing?");
  assert.equal(view.haptics, 0);
  if (state.generation.current.matches(epoch))
    state.setTurns([{ ...turn, status: "complete" }]);
  assert.equal(view.render().turns[0].status, "complete");
});

test("explicit New chat clears content, aborts and fences late completions", () => {
  const view = harness();
  let state = view.render();
  const request = new AbortController();
  state.request.current = request;
  state.flow.current.queue("Passing?");
  state.activeTurn.current = 1;
  state.activeQuestion.current = "Passing?";
  state.hostedRequests.current.set(1, { message: "Passing?" });
  state.savedConsent.current = "scope";
  state.savedChoiceScope.current = "identity";
  state.setTurns([turn]);
  state.setMessage("Unsent follow-up");
  state.setBusy(true);
  state.setAwaitingReply(true);
  state.setChecking(true);
  state.setPairing(true);
  state.setPairCode("12345678");
  state.setDisclosure(true);
  state.setShareSaved(true);
  state.setPlanUndo({ id: "1" });
  state.setPlanNotice({ id: "1", text: "Added" });
  state.setReconnectAvailable(true);
  state.setConnection("Connected");
  state.setMode("ai");
  state = view.render();
  const epoch = state.generation.current.value;
  view.pressNewChat();
  const confirm = view.alerts[0].buttons[1];
  assert.equal(confirm.text, "New chat");
  assert.equal(confirm.style, "destructive");
  confirm.onPress!();
  const after = view.render();
  assert.equal(after.message, "");
  assert.deepEqual(after.turns, []);
  assert.equal(request.signal.aborted, true);
  assert.equal(after.request.current, null);
  assert.equal(after.generation.current.matches(epoch), false);
  assert.equal(after.flow.current.question, null);
  assert.equal(after.activeTurn.current, null);
  assert.equal(after.activeQuestion.current, "");
  assert.equal(after.hostedRequests.current.size, 0);
  assert.equal(after.savedConsent.current, null);
  assert.equal(after.savedChoiceScope.current, null);
  for (const key of [
    "busy",
    "awaitingReply",
    "checking",
    "pairing",
    "disclosure",
    "shareSaved",
    "reconnectAvailable",
  ])
    assert.equal(after[key], false, key);
  assert.equal(after.planUndo, null);
  assert.equal(after.planNotice, null);
  assert.equal(after.pairCode, "");
  assert.equal(after.connection, "");
  assert.equal(after.mode, "auto");
  assert.equal(view.haptics, 1);
  if (after.generation.current.matches(epoch)) after.setTurns([turn]);
  assert.deepEqual(view.render().turns, []);
  view.pressNewChat();
  assert.equal(view.alerts.length, 1);
});

test("a confirmation left open cannot reset Coach after unmount", () => {
  const view = harness();
  let state = view.render();
  state.setMessage("Keep this draft");
  state = view.render();
  const epoch = state.generation.current.value;
  view.pressNewChat();
  state.mounted.current = false;
  view.alerts[0].buttons[1].onPress!();
  assert.equal(view.render().message, "Keep this draft");
  assert.equal(state.generation.current.value, epoch);
  assert.equal(view.haptics, 0);
});

test("browser preview confirmation preserves Cancel and confirmed reset behavior", () => {
  for (const choice of [false, true]) {
    const view = harness("en", choice);
    let state = view.render();
    const request = new AbortController();
    state.request.current = request;
    state.setMessage("Unsent draft");
    state = view.render();
    const epoch = state.generation.current.value;
    view.pressNewChat();
    assert.equal(view.alerts.length, 0);
    assert.equal(view.browserPrompts.length, 1);
    assert.match(view.browserPrompts[0], /conversation.*unsent/);
    assert.match(view.browserPrompts[0], /OK: New chat/);
    assert.equal(view.render().message, choice ? "" : "Unsent draft");
    assert.equal(request.signal.aborted, choice);
    assert.equal(state.generation.current.matches(epoch), !choice);
  }
});

test("Coach opens online-first without setup requests or replacement replies", () => {
  for (const remoteEnabled of [false, true]) {
    const view = harness("en", undefined, { remoteEnabled });
    const state = view.render();
    assert.equal(state.mode, "auto");
    assert.equal(state.flow.current.question, null);
    assert.equal(state.flow.current.take("no-consent"), null);
    assert.equal(state.request.current, null);
    assert.deepEqual(state.turns, []);
    assert.equal(state.savedConsent.current, null);
    assert.equal(state.disclosure, false);
  }
});

test("actual New chat clears explicit saved-training opt-out so a current expanded grant can default on", () => {
  const view = harness();
  const state = view.render();
  state.savedChoiceScope.current = "synthetic-exact-scope";
  state.setShareSaved(false);
  view.render();
  view.pressNewChat();
  const next = view.render();
  assert.equal(next.savedChoiceScope.current, null);
  assert.equal(next.shareSaved, false);
});
