import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { CoachSendFlow } from "../src/coachAi/sendFlow";
import { ChatGeneration } from "../src/coachAi/memory";
import { queueChatTurn, updateChatTurn } from "../src/coachAi/conversation";
import { coachAccountAgeAllowed } from "../src/coachAi/guardianConsent";
import { ServiceError } from "../src/coachAi/serviceResponse";
import { aiAccountCopy } from "../src/i18n/aiAccount";
import { coachOnlinePresentation } from "../src/i18n/coachOnlinePresentation";
import { guardianCoachCopy } from "../src/i18n/guardianCoach";

// Execute the screen's real entry/discovery handlers with synthetic metadata.
// No account, email service, native UI, or AI provider is contacted.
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
const handlers = ["send", "openPlayerSignIn", "checkConnection", "markTurn", "failTurn"];
const script = ts.transpileModule(
  coach
    .body!.statements.filter(
      (node) =>
        ts.isFunctionDeclaration(node) && handlers.includes(node.name?.text ?? ""),
    )
    .map((node) => node.getText(source))
    .join("\n"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
).outputText;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}
const metadata = {
  base: "https://coach.example.invalid",
  chatAvailable: true,
  chatProvider: "openai",
  accountRequired: true,
  guardianConsentSupported: true,
};
function harness(options: { known?: boolean; signedIn?: boolean } = {}) {
  let discoveries = 0,
    sessions = 0,
    continuations = 0;
  const navigations: string[] = [];
  const account = { userId: options.signedIn ? "synthetic-player" : null, revision: 0 };
  const scope: any = {
    message: "  How should I approach my current plan?  ",
    turns: [],
    busy: false,
    checking: false,
    disclosure: false,
    pairing: false,
    permissionPopup: false,
    signInRequired: false,
    service: options.known ? metadata : null,
    signInOpening: { current: false },
    sendEntry: { current: false },
    currentPlayerAccount: { current: account },
    currentAgeBand: { current: "adult" },
    mounted: { current: true },
    allowed: true,
    remoteAllowed: { current: true },
    generation: { current: new ChatGeneration() },
    accountConversation: { current: false },
    flow: { current: new CoachSendFlow() },
    request: { current: null },
    nextId: { current: 0 },
    activeTurn: { current: null },
    activeQuestion: { current: "" },
    nearBottom: { current: false },
    explicitOnline: { current: false },
    COACH_REMOTE_ENABLED: true,
    COACH_DEV_ENABLED: false,
    HOSTED_COACH_REQUESTED: false,
    queueChatTurn,
    updateChatTurn,
    coachAccountAgeAllowed,
    socialAgeAllowed: (age: string) => ["adult", "13to17"].includes(age),
    accountText: aiAccountCopy("en"),
    onlineText: coachOnlinePresentation("en"),
    guardianText: guardianCoachCopy("en"),
    ServiceError,
    haptic: () => {},
    navigation: { navigate: (route: string) => navigations.push(route) },
    setReconnectAvailable: () => {},
    setPairCode: () => {},
    setConnection: (value: string) => (scope.connection = value),
    setChecking: (value: boolean) => (scope.checking = value),
    setPairing: (value: boolean) => (scope.pairing = value),
    setDisclosure: (value: boolean) => (scope.disclosure = value),
    setService: (value: unknown) => (scope.service = value),
    setSignInRequired: (value: boolean) => (scope.signInRequired = value),
    setMessage: (value: string) => (scope.message = value),
    setTurns: (update: (previous: unknown[]) => unknown[]) =>
      (scope.turns = update(scope.turns)),
    discoverCoachService: async () => {
      discoveries++;
      return metadata;
    },
    getPlayerAiSession: async () => {
      sessions++;
      return {
        data: { session: { user: { id: account.userId } } },
        accountRevision: account.revision,
      };
    },
    requireGuardianConsentClient: () => ({
      registerAge: async (ageBand: string, accountId: string) => ({ ageBand, accountId }),
    }),
    coachPermissionStore: { load: async () => {}, getSnapshot: () => ({ record: null }) },
    pendingAdultDeclaration: () => false,
    guardianConsent: { current: null },
    continueQuestion: async () => continuations++,
  };
  const api = new Function(
    "scope",
    `with(scope) { ${script}; return { send, openPlayerSignIn }; }`,
  )(scope);
  return {
    scope,
    ...api,
    navigations,
    counts: () => ({ discoveries, sessions, continuations }),
  };
}

test("cold signed-out Send resolves the account gate before consuming the draft or queuing a bubble", async () => {
  const h = harness();
  const draft = h.scope.message;
  await h.send();
  assert.equal(h.scope.message, draft);
  assert.deepEqual(h.scope.turns, []);
  assert.equal(h.scope.flow.current.question, null);
  assert.equal(h.scope.nextId.current, 0);
  assert.equal(h.scope.signInRequired, true);
  assert.equal(h.scope.checking, false);
  assert.deepEqual(h.navigations, ["SocialAccount"]);
  assert.deepEqual(h.counts(), { discoveries: 1, sessions: 0, continuations: 0 });
});

test("known signed-out Send and Sign in open the existing account flow once and preserve the draft", async () => {
  const h = harness({ known: true });
  const draft = h.scope.message;
  await Promise.all([h.send(), h.send()]);
  h.openPlayerSignIn();
  assert.deepEqual(h.navigations, ["SocialAccount"]);
  assert.equal(h.scope.message, draft);
  assert.deepEqual(h.scope.turns, []);
  assert.deepEqual(h.counts(), { discoveries: 0, sessions: 0, continuations: 0 });
});

test("duplicate cold presses share one metadata check and cannot consume the draft", async () => {
  const h = harness();
  const health = deferred<unknown>();
  let calls = 0;
  h.scope.discoverCoachService = () => {
    calls++;
    return health.promise;
  };
  const first = h.send();
  await h.send();
  assert.equal(calls, 1);
  health.resolve(metadata);
  await first;
  assert.deepEqual(h.scope.turns, []);
  assert.deepEqual(h.navigations, ["SocialAccount"]);
});

test("signing in retains the draft until the next explicit Send enters normal consent continuation", async () => {
  const h = harness();
  await h.send();
  h.scope.currentPlayerAccount.current = { userId: "synthetic-player", revision: 1 };
  h.scope.signInRequired = false;
  const account = h.scope.currentPlayerAccount.current;
  h.scope.getPlayerAiSession = async () => ({
    data: { session: { user: { id: account.userId } } },
    accountRevision: account.revision,
  });
  await h.send();
  assert.equal(h.scope.message, "");
  assert.equal(h.scope.turns.length, 1);
  assert.equal(h.scope.turns[0].question, "How should I approach my current plan?");
  assert.equal(h.counts().continuations, 1);
  assert.deepEqual(h.navigations, ["SocialAccount"]);
});

test("an expired session discovered in flight keeps one failed turn and gates Retry on sign-in", async () => {
  const h = harness({ known: true, signedIn: true });
  h.scope.getPlayerAiSession = async () => {
    throw new ServiceError(aiAccountCopy("en").required, "auth_required");
  };
  await h.send();
  assert.equal(h.scope.turns.length, 1);
  assert.equal(h.scope.turns[0].status, "failed");
  assert.equal(h.scope.message, "How should I approach my current plan?");
  assert.equal(h.scope.signInRequired, true);
  assert.equal(h.counts().continuations, 0);
  assert.deepEqual(h.navigations, []);
  const failed = h.scope.turns[0];
  await h.send(failed.question, failed.id);
  assert.equal(h.scope.turns.length, 1);
  assert.equal(h.scope.turns[0], failed);
  assert.equal(h.scope.nextId.current, 1);
  assert.deepEqual(h.navigations, ["SocialAccount"]);
});

test("account permission setup failures retain their localized cause instead of reporting a connection failure", async () => {
  for (const locale of ["en", "es"] as const) {
    const online = coachOnlinePresentation(locale);
    const account = aiAccountCopy(locale);
    const guardian = guardianCoachCopy(locale);
    for (const [code, expected] of [
      ["guardian_unavailable", online.permissionUnavailable],
      ["guardian_required", guardian.parentNeeded],
      ["permission_required", online.permissionNeeded],
      ["account_changed", account.changed],
      ["auth_unavailable", account.unavailable],
    ]) {
      const h = harness({ known: true, signedIn: true });
      h.scope.onlineText = online;
      h.scope.accountText = account;
      h.scope.guardianText = guardian;
      h.scope.requireGuardianConsentClient = () => ({
        registerAge: async () => {
          throw new ServiceError("PRIVATE backend diagnostic", code);
        },
      });
      await h.send();
      assert.equal(h.scope.turns.length, 1, `${locale}:${code}`);
      assert.equal(h.scope.turns[0].status, "failed");
      assert.equal(h.scope.turns[0].note, expected, `${locale}:${code}`);
      assert.equal(h.scope.message, "How should I approach my current plan?");
      assert.equal(h.scope.checking, false);
      assert.equal(h.scope.signInRequired, false);
      assert.equal(h.counts().continuations, 0);
    }
  }
});

test("a signed-in health failure still reports a connection failure and retains the unsent question", async () => {
  const h = harness({ known: true, signedIn: true });
  h.scope.discoverCoachService = async () => {
    throw Error("PRIVATE network diagnostic");
  };
  await h.send();
  assert.equal(h.scope.turns[0].note, coachOnlinePresentation("en").connectionFailed);
  assert.equal(h.scope.message, "How should I approach my current plan?");
  assert.equal(h.counts().sessions, 0);
  assert.equal(h.counts().continuations, 0);
});

test("account, age, reset and unmount changes fence a pending signed-out preflight", async () => {
  for (const change of ["account", "revision", "age", "reset", "unmount"]) {
    const h = harness();
    const draft = h.scope.message;
    const health = deferred<unknown>();
    h.scope.discoverCoachService = () => health.promise;
    const sending = h.send();
    if (change === "account")
      h.scope.currentPlayerAccount.current = { userId: "different-player", revision: 2 };
    if (change === "revision")
      h.scope.currentPlayerAccount.current = { userId: null, revision: 2 };
    if (change === "age") h.scope.currentAgeBand.current = "under13";
    if (change === "reset") h.scope.generation.current.reset();
    if (change === "unmount") h.scope.mounted.current = false;
    health.resolve(metadata);
    await sending;
    assert.equal(h.scope.message, draft, change);
    assert.deepEqual(h.scope.turns, [], change);
    assert.deepEqual(h.navigations, [], change);
    assert.equal(h.counts().continuations, 0, change);
  }
});

test("a failed metadata check retains the unsent draft and allows another explicit attempt", async () => {
  const h = harness();
  const draft = h.scope.message;
  h.scope.discoverCoachService = async () => {
    throw Error("synthetic offline");
  };
  await h.send();
  assert.equal(h.scope.message, draft);
  assert.deepEqual(h.scope.turns, []);
  assert.equal(h.scope.connection, coachOnlinePresentation("en").connectionFailed);
  assert.equal(h.scope.checking, false);
  h.scope.discoverCoachService = async () => metadata;
  await h.send();
  assert.deepEqual(h.navigations, ["SocialAccount"]);
});
