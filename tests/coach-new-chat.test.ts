import { coachAccountAgeAllowed } from "../src/coachAi/guardianConsent";
import { guardianCoachCopy } from "../src/i18n/guardianCoach";
import { aiAccountCopy } from "../src/i18n/aiAccount";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { CoachSendFlow } from "../src/coachAi/sendFlow";
import { ChatGeneration } from "../src/coachAi/memory";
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
const reset = coach.body!.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "newChat",
)!;
assert.ok(reset);
const script = ts.transpileModule(
  `${source.text.slice(coach.getStart(source), reset.end).replace(/^export /, "")}
  return {
    message, turns, busy, awaitingReply, checking, connection, pairing, pairCode,
    disclosure, planUndo, planNotice, reconnectAvailable, mode,
    setMessage, setTurns, setBusy, setAwaitingReply, setChecking, setConnection,
    setPairing, setPairCode, setDisclosure, setPlanUndo,
    setPlanNotice, setReconnectAvailable, setMode, request, flow, generation,
    activeTurn, activeQuestion, hostedRequests, savedConsent,
    nearBottom, mounted, editMessage, newChat
  }; }`,
  { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } },
).outputText;

type Element = { props: Record<string, any>; children: Element[] };
function harness(
  locale: "en" | "es" = "en",
  configuration: { remoteEnabled?: boolean; hostedAgeBlocked?: boolean } = {},
) {
  let cursor = 0;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  let header: any;
  const routes: string[] = [];
  const navigation = {
    setOptions: (options: unknown) => (header = options),
    navigate: (route: string) => routes.push(route),
  };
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
    analysisCoachText,
    coachPresentation: (text: string) => text,
    haptic: () => haptics++,
    Text: "Text",
    View: "View",
    ScalePressable: "ScalePressable",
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
    routes,
    headerActions: () => header.headerRight().children,
    pressSettings: () => header.headerRight().children[0].props.onPress(),
    get haptics() {
      return haptics;
    },
  };
}

const turn = { id: 1, question: "Passing?", status: "sending" };

test("Coach header only opens Settings and preserves the draft, conversation and pending request", () => {
  for (const locale of ["en", "es"] as const) {
    const view = harness(locale);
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
    state.setPlanNotice({ id: "1", text: "Added" });
    state.hostedRequests.current.set(1, { message: "Passing?" });
    state = view.render();
    const epoch = state.generation.current.value;
    const before = JSON.stringify(state);
    const actions = view.headerActions();
    assert.equal(actions.length, 1);
    assert.equal(
      actions[0].props.accessibilityLabel,
      analysisCoachText("Settings", locale),
    );
    view.pressSettings();
    assert.deepEqual(view.routes, ["Settings"]);
    assert.equal(JSON.stringify(view.render()), before);
    assert.equal(request.signal.aborted, false);
    assert.equal(state.generation.current.matches(epoch), true);
    assert.equal(state.flow.current.question, "Passing?");
    assert.equal(view.haptics, 0);
    if (state.generation.current.matches(epoch))
      state.setTurns([{ ...turn, status: "complete" }]);
    assert.equal(view.render().turns[0].status, "complete");
  }
});

test("internal conversation reset clears content, aborts and fences late completions", () => {
  const view = harness();
  let state = view.render();
  const request = new AbortController();
  state.request.current = request;
  state.flow.current.queue("Passing?");
  state.activeTurn.current = 1;
  state.activeQuestion.current = "Passing?";
  state.hostedRequests.current.set(1, { message: "Passing?" });
  state.savedConsent.current = "scope";
  state.setTurns([turn]);
  state.setMessage("Unsent follow-up");
  state.setBusy(true);
  state.setAwaitingReply(true);
  state.setChecking(true);
  state.setPairing(true);
  state.setPairCode("12345678");
  state.setDisclosure(true);
  state.setPlanUndo({ id: "1" });
  state.setPlanNotice({ id: "1", text: "Added" });
  state.setReconnectAvailable(true);
  state.setConnection("Connected");
  state.setMode("ai");
  state = view.render();
  const epoch = state.generation.current.value;
  state.newChat();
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
  for (const key of [
    "busy",
    "awaitingReply",
    "checking",
    "pairing",
    "disclosure",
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
});

test("Coach opens online-first without setup requests or replacement replies", () => {
  for (const remoteEnabled of [false, true]) {
    const view = harness("en", { remoteEnabled });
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

test("internal conversation reset clears provider-scoped disclosure approval without introducing a sharing choice", () => {
  const view = harness();
  const state = view.render();
  state.savedConsent.current = "synthetic-provider-scope";
  state.newChat();
  const next = view.render();
  assert.equal(next.savedConsent.current, null);
  assert.equal("shareSaved" in next, false);
  assert.equal("savedChoiceScope" in next, false);
});
