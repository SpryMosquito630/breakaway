import {
  coachAccountAgeAllowed,
  guardianCoachAllowed,
  guardianLocalPermissionAllowed,
  type GuardianCoachConsent,
} from "../src/coachAi/guardianConsent";
import { guardianCoachCopy } from "../src/i18n/guardianCoach";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
import { readFileSync } from "node:fs";
import { CoachSendFlow } from "../src/coachAi/sendFlow";
import { ChatGeneration, buildCoachRequest } from "../src/coachAi/memory";
import {
  createCoachPermissionStore,
  COACH_PERMISSION_POLICY,
  permissionFor,
  permissionMatches,
} from "../src/coachAi/permission";
import {
  openAiCoachBasicAllowed,
  openAiCoachConsentScope,
  openAiCoachSavedTrainingIncluded,
  assertOpenAiCoachPermission,
} from "../src/coachAi/openAiCoachConsent";
import {
  coachConsentKey,
  coachRequestFailure,
  ServiceError,
} from "../src/coachAi/serviceResponse";
import {
  coachContextWithCoverage,
  validateCoachReply,
} from "../src/coachAi/recommendations";
import { hostedCoachAccess } from "../src/coachAi/hostedCoachEligibility";
import { coachOnlinePresentation } from "../src/i18n/coachOnlinePresentation";
import { stableHostedCoachRequest } from "../src/coachAi/hostedCoachRequest";
import { validPaidRequestId, readAIUsage } from "../src/coachAi/usage";
import { remoteCoachContextWithCoverage } from "../src/coachAi/remoteCoachContext";
import { queueChatTurn, updateChatTurn } from "../src/coachAi/conversation";
import { initialData, type AgeBand } from "../src/domain/model";
import { drills } from "../src/data/drills";

const source = ts.createSourceFile(
  "Coach.tsx",
  readFileSync("src/screens/Coach.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
function compile(name: string, scope: Record<string, unknown>) {
  let declaration: ts.FunctionDeclaration | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) declaration = node;
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(declaration, name);
  const text = ts.transpileModule(declaration.getText(source), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${text};return ${name};`)(
    ...Object.values(scope),
  );
}
function jsxHandler(component: string, attribute: string) {
  let expression: ts.Expression | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(source) === component) {
      const prop = node.attributes.properties.find(
        (item) => ts.isJsxAttribute(item) && item.name.getText(source) === attribute,
      ) as ts.JsxAttribute | undefined;
      if (prop?.initializer && ts.isJsxExpression(prop.initializer))
        expression = prop.initializer.expression;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(expression);
  return expression.getText(source);
}
function permissionStore(initial?: unknown) {
  let raw: string | null = initial === undefined ? null : JSON.stringify(initial);
  return createCoachPermissionStore({
    read: async () => raw,
    write: async (value) => {
      raw = value;
    },
    remove: async () => {
      raw = null;
    },
  });
}
function active(provider = "openai", hosted = false) {
  return {
    base: "https://synthetic.example/api/replay",
    chatProvider: provider,
    chatAvailable: true,
    chatMemoryAvailable: true,
    chatDevAllowed: true,
    chatPairRequired: false,
    hostedCoach: hosted,
  };
}
async function continuation(
  options: { age?: AgeBand; provider?: string; hosted?: boolean; stored?: unknown } = {},
) {
  const store = permissionStore(options.stored);
  await store.load();
  const flow = new CoachSendFlow();
  const generation = new ChatGeneration();
  const service = active(options.provider, options.hosted);
  const age = options.age;
  const sent: string[] = [];
  let popup = false,
    disclosure = false,
    offline = 0;
  const scope: any = {
    mounted: { current: true },
    remoteAllowed: { current: true },
    flow: { current: flow },
    generation: { current: generation },
    COACH_REMOTE_ENABLED: true,
    requestConsentScope: () =>
      openAiCoachConsentScope(service, store.getSnapshot().revision, age),
    coachPermissionStore: store,
    currentAgeBand: { current: age },
    hostedCoachAccess,
    coachAccountAgeAllowed,
    guardianCoachAllowed,
    guardianLocalPermissionAllowed,
    guardianConsent: { current: null },
    guardianText: guardianCoachCopy("en"),
    onlineText: coachOnlinePresentation("en"),
    openAiCoachBasicAllowed,
    permissionMatches,
    permissionText: (value: string) => value,
    savedConsent: { current: null },
    explicitOnline: { current: false },
    permissionQuestionEpoch: { current: 0 },
    setPermissionPopup: (value: boolean) => {
      popup = value;
    },
    setDisclosure: (value: boolean) => {
      disclosure = value;
    },
    setPairCode: () => {},
    setPairing: () => {},
    markTurn: () => {},
    cancelQuestion: () => {
      offline++;
      flow.cancel();
    },
    sendAI: async (question: string) => {
      sent.push(question);
    },
  };
  scope.basicPermission = compile("basicPermission", scope);
  scope.openAiCoachSavedTrainingIncluded = openAiCoachSavedTrainingIncluded;
  scope.savedTrainingIncluded = compile("savedTrainingIncluded", scope);
  const run = compile("continueQuestion", scope);
  const pending: Promise<void>[] = [];
  const popupScope = {
    ...scope,
    service,
    setConnection: () => {},
    continueQuestion: (value: unknown) => {
      const task = run(value);
      pending.push(task);
      return task;
    },
  };
  const onDone = new Function(
    ...Object.keys(popupScope),
    `return (${jsxHandler("CoachPermissionPopup", "onDone")});`,
  )(...Object.values(popupScope));
  return {
    store,
    flow,
    generation,
    service,
    scope,
    run,
    onDone,
    sent,
    pending,
    popup: () => popup,
    disclosure: () => disclosure,
    offline: () => offline,
  };
}

test("actual first-use Allow sends the queued adult OpenAI question once; subsequent Send has no modal", async () => {
  for (const hosted of [false, true]) {
    const h = await continuation({ age: "adult", hosted });
    h.flow.queue("First question");
    await h.run(h.service);
    assert.equal(h.popup(), true);
    assert.equal(h.disclosure(), false);
    assert.deepEqual(h.sent, []);
    await h.store.save(permissionFor("adult", "allowed")!);
    h.onDone("allowed");
    h.onDone("allowed");
    await Promise.all(h.pending);
    assert.deepEqual(h.sent, ["First question"]);
    assert.equal(h.popup(), false);
    assert.equal(h.disclosure(), false);
    h.flow.queue("Second question");
    await h.run(h.service);
    assert.deepEqual(h.sent, ["First question", "Second question"]);
    assert.equal(h.disclosure(), false);
    assert.equal(h.scope.savedTrainingIncluded(h.service), true);
  }
});

test("decline, clear, stale popup and duplicated continuation never send an unapproved question", async () => {
  const h = await continuation({ age: "adult" });
  h.flow.queue("Do not send");
  await h.run(h.service);
  await h.store.save(permissionFor("adult", "declined")!);
  h.onDone("declined");
  await Promise.all(h.pending);
  assert.deepEqual(h.sent, []);
  h.flow.queue("Still not allowed");
  await h.run(h.service);
  assert.deepEqual(h.sent, []);
  await h.store.save(permissionFor("adult", "allowed")!);
  h.flow.queue("Stale queued question");
  h.scope.permissionQuestionEpoch.current = h.generation.value;
  h.generation.reset();
  h.onDone("allowed");
  assert.deepEqual(h.sent, []);
  await h.store.clear();
  h.flow.queue("After clear");
  await h.run(h.service);
  assert.deepEqual(h.sent, []);
  assert.equal(h.popup(), true);
});

test("OpenAI permission cannot authorize Gemini or nonadult private/public access", async () => {
  const h = await continuation({ age: "adult", provider: "gemini" });
  await h.store.save(permissionFor("adult", "allowed")!);
  h.flow.queue("Other provider");
  await h.run(h.service);
  assert.equal(h.disclosure(), true);
  assert.deepEqual(h.sent, []);
  for (const hosted of [false, true]) {
    for (const age of [undefined, "under13", "13to17"] as const) {
      const p = await continuation({ age, hosted });
      if (age === "13to17") await p.store.save(permissionFor(age, "allowed")!);
      p.flow.queue("Private question");
      await p.run(p.service);
      assert.equal(p.disclosure(), false);
      assert.equal(p.popup(), false);
      assert.deepEqual(p.sent, []);
      assert.equal(p.flow.question, null);
      assert.equal(openAiCoachBasicAllowed("openai", p.store.getSnapshot(), age), false);
    }
  }
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
async function sending(
  options: {
    savedAllowed?: boolean;
    provider?: "openai" | "gemini";
    legacyGrant?: boolean;
    reportedUsage?: unknown;
    age?: AgeBand;
    account?: boolean;
    guardian?: GuardianCoachConsent | null;
    requestError?: Error;
  } = {},
) {
  const store = permissionStore(
    options.legacyGrant
      ? {
          version: 1,
          provider: "openai",
          policy: "openai-coach-basic-2026-11-v1",
          ageBand: "adult",
          decision: "allowed",
          declarant: "self",
        }
      : undefined,
  );
  await store.load();
  if (!options.legacyGrant)
    await store.save(
      permissionFor("adult", "allowed", undefined, options.savedAllowed ?? true)!,
    );
  const data = initialData();
  data.profile.ageBand = options.age ?? "adult";
  data.plan = ["sole"];
  data.history = [
    {
      id: "s",
      date: new Date().toISOString(),
      seconds: 60,
      done: 1,
      total: 1,
      skipped: 0,
      completed: true,
    },
  ];
  const service: any = {
    ...active(options.provider),
    ...(options.account
      ? {
          accountRequired: true,
          guardianConsentSupported: true,
          coachIdentity: "00000000-0000-4000-8000-000000000001",
          accountRevision: 0,
        }
      : {}),
  };
  if (options.age === "13to17" && options.account)
    await store.save(
      permissionFor(
        "13to17",
        "allowed",
        service.coachIdentity,
        options.guardian?.savedTrainingAllowed === true,
      )!,
    );
  const auth = deferred<any>();
  let calls = 0;
  const bodies: any[] = [];
  const notices: string[] = [];
  const usageReports: unknown[] = [];
  const signInReports: boolean[] = [];
  let rows: any[] = [];
  const scope: any = {
    allowed: true,
    COACH_PERMISSION_POLICY,
    generation: { current: new ChatGeneration() },
    coachPermissionStore: store,
    openAiCoachConsentScope,
    openAiCoachBasicAllowed,
    assertOpenAiCoachPermission,
    currentAgeBand: { current: options.age ?? "adult" },
    hostedCoachAccess,
    coachAccountAgeAllowed,
    guardianCoachAllowed,
    guardianLocalPermissionAllowed,
    guardianConsent: { current: options.guardian ?? null },
    guardianText: guardianCoachCopy("en"),
    onlineText: coachOnlinePresentation("en"),
    savedConsent: { current: null },
    requestConsentScope: () =>
      openAiCoachConsentScope(service, store.getSnapshot().revision, "adult"),
    openAiCoachSavedTrainingIncluded,
    COACH_DEV_ENABLED: true,
    coachPairRevision: () => 0,
    request: { current: null },
    setMode: () => {},
    setBusy: () => {},
    markTurn: () => {},
    connectedClient: { auth: { getSession: () => auth.promise } },
    getPlayerAiSession: () => auth.promise,
    mounted: { current: true },
    remoteAllowed: { current: true },
    flow: { current: new CoachSendFlow() },
    coachContextWithCoverage,
    remoteCoachContextWithCoverage,
    data,
    catalog: [...drills],
    buildCoachRequest,
    turns: [],
    activeTurn: { current: 1 },
    setConnection: () => {},
    setAwaitingReply: () => {},
    pairingStorageNotice: "",
    hostedRequests: { current: new Map() },
    stableHostedCoachRequest,
    randomUUID: () => "00000000-0000-4000-8000-000000000001",
    readAIUsage,
    setUsage: (value: unknown) => {
      usageReports.push(value);
    },
    usageSequence: { current: 0 },
    usageRequest: { current: null },
    paidRequestActive: { current: false },
    requestService: async (...args: any[]) => {
      calls++;
      bodies.push(JSON.parse(args[2]));
      if (options.requestError) throw options.requestError;
      return {
        source: service.chatProvider,
        reply: "A bounded answer",
        drillIds: [],
        ...(options.reportedUsage ? { usage: options.reportedUsage } : {}),
      };
    },
    validateCoachReply,
    setTurns: (fn: any) => {
      rows = fn(rows);
    },
    updateChatTurn,
    setMessage: () => {},
    setReconnectAvailable: () => {},
    setSignInRequired: (value: boolean) => signInReports.push(value),
    coachRequestFailure,
    ServiceError,
    failTurn: (note: string) => {
      notices.push(note);
    },
    setService: () => {},
    setDisclosure: () => {},
    setPairing: () => {},
    consentKey: coachConsentKey,
  };
  scope.requestConsentScope = compile("requestConsentScope", scope);
  scope.basicPermission = compile("basicPermission", scope);
  scope.savedTrainingIncluded = compile("savedTrainingIncluded", scope);
  const run = compile("sendAI", scope);
  return {
    store,
    data,
    service,
    auth,
    scope,
    run,
    bodies,
    notices,
    usageReports,
    signInReports,
    calls: () => calls,
  };
}

test("actual in-flight account expiry preserves the question for retry and exposes sign-in recovery", async () => {
  const h = await sending({
    account: true,
    requestError: new ServiceError(
      "Sign in to your player account to use AI.",
      "auth_required",
    ),
  });
  await h.store.save(permissionFor("adult", "allowed", h.service.coachIdentity)!);
  h.auth.resolve({
    data: { session: { user: { id: h.service.coachIdentity } } },
    accountRevision: 0,
  });
  await h.run("Keep this question", h.service);
  assert.equal(h.calls(), 1);
  assert.deepEqual(h.signInReports, [true]);
  assert.match(h.notices[0], /Sign in/);
  assert.equal(
    h.scope.hostedRequests.current.size,
    1,
    "retry keeps its stable request identity",
  );
  assert.equal(
    h.scope.flow.current.question,
    null,
    "recovery never automatically resends",
  );
});

test("actual sendAI freezes permission before auth; clear then reallow during auth sends nothing", async () => {
  const h = await sending();
  const request = h.run("Question", h.service);
  await h.store.clear();
  await h.store.save(permissionFor("adult", "allowed")!);
  h.auth.resolve({ data: { session: null } });
  await request;
  assert.equal(h.calls(), 0);
  assert.match(h.notices[0], /permission changed/);
});

test("actual expanded grants automatically include saved training and preserve stored saved-data refusal", async () => {
  for (const savedAllowed of [undefined, false, true]) {
    const h = await sending({ savedAllowed });
    h.auth.resolve({ data: { session: null } });
    await h.run("Question", h.service);
    assert.equal(h.calls(), 1);
    const body = h.bodies[0];
    assert.equal(body.includeSavedTraining, savedAllowed !== false);
    for (const key of ["currentPlan", "sessionHistory", "selfReportedTests"])
      assert.equal(key in body.context, savedAllowed !== false);
  }
});

test("actual Gemini disclosure automatically includes saved training once, only for the approved provider scope", async () => {
  const h = await sending({ provider: "gemini" });
  assert.equal(h.scope.savedTrainingIncluded(h.service), false);
  let handler: ts.Expression | undefined;
  const visit = (node: ts.Node) => {
    if (
      ts.isJsxSelfClosingElement(node) &&
      node.tagName.getText(source) === "Button" &&
      node.getText(source).includes('permissionText("Use OpenAI for Coach")')
    ) {
      const attribute = node.attributes.properties.find(
        (prop) => ts.isJsxAttribute(prop) && prop.name.getText(source) === "onPress",
      ) as ts.JsxAttribute;
      if (attribute.initializer && ts.isJsxExpression(attribute.initializer))
        handler = attribute.initializer.expression;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(handler);
  const pending: Promise<void>[] = [];
  const scope = {
    ...h.scope,
    service: h.service,
    sendAI: (question: string, service: unknown) => {
      const task = h.run(question, service);
      pending.push(task);
      return task;
    },
  };
  const onPress = new Function(
    ...Object.keys(scope),
    `return (${handler.getText(source)});`,
  )(...Object.values(scope));
  h.scope.flow.current.queue("Review my plan");
  h.auth.resolve({ data: { session: null } });
  onPress();
  onPress();
  await Promise.all(pending);
  assert.equal(h.calls(), 1);
  assert.equal(h.bodies[0].includeSavedTraining, true);
  assert.ok(h.bodies[0].context.currentPlan.length);
  assert.ok(h.bodies[0].context.sessionHistory.length);
  assert.equal(
    h.scope.savedTrainingIncluded({ ...h.service, base: "https://other.invalid" }),
    false,
  );
  assert.equal(
    h.scope.savedTrainingIncluded({ ...h.service, coachIdentity: "another-account" }),
    false,
  );
  h.scope.savedConsent.current = null;
  assert.equal(h.scope.savedTrainingIncluded(h.service), false);
});

test("permission scope binds provider, endpoint, account, pair, policy revision and age", () => {
  const service = { ...active(), coachIdentity: "a", chatPairToken: "private-pair-a" };
  const scope = openAiCoachConsentScope(service, 4, "adult");
  for (const changed of [
    { ...service, chatProvider: "gemini" },
    { ...service, base: "https://other.example" },
    { ...service, coachIdentity: "b" },
    { ...service, chatPairToken: "private-pair-b" },
  ])
    assert.notEqual(openAiCoachConsentScope(changed, 4, "adult"), scope);
  assert.notEqual(openAiCoachConsentScope(service, 5, "adult"), scope);
  assert.notEqual(openAiCoachConsentScope(service, 4, "13to17"), scope);
  let revision = 4,
    allowed = true;
  const permission = {
    expectedRevision: 4,
    allowed: () => allowed,
    revision: () => revision,
  };
  assert.doesNotThrow(() => assertOpenAiCoachPermission(permission));
  allowed = false;
  assert.throws(() => assertOpenAiCoachPermission(permission), /permission changed/);
  allowed = true;
  revision = 6;
  assert.throws(() => assertOpenAiCoachPermission(permission), /permission changed/);
});

test("actual Send never discovers or fabricates an answer for blocked ages or missing setup", async () => {
  for (const age of [undefined, "under13", "13to17", "adult"] as const) {
    const notices: string[] = [];
    let discoveries = 0;
    let rows: any[] = [];
    let draft = "A football question";
    const scope = {
      message: draft,
      busy: false,
      checking: false,
      disclosure: false,
      pairing: false,
      permissionPopup: false,
      sendEntry: { current: false },
      setReconnectAvailable: () => {},
      haptic: () => {},
      setConnection: () => {},
      nextId: { current: 0 },
      activeTurn: { current: null },
      activeQuestion: { current: "" },
      nearBottom: { current: false },
      setTurns: (update: (old: any[]) => any[]) => {
        rows = update(rows);
      },
      queueChatTurn,
      setMessage: (value: string) => {
        draft = value;
      },
      allowed: false,
      COACH_REMOTE_ENABLED: false,
      hostedCoachAccess,
      coachAccountAgeAllowed,
      guardianCoachAllowed,
      guardianLocalPermissionAllowed,
      guardianConsent: { current: null },
      guardianText: guardianCoachCopy("en"),
      currentAgeBand: { current: age },
      onlineText: coachOnlinePresentation("en"),
      failTurn: (note: string) => {
        notices.push(note);
        draft = "A football question";
      },
      explicitOnline: { current: false },
      flow: { current: new CoachSendFlow() },
      checkConnection: async () => {
        discoveries++;
      },
    };
    await compile("send", scope)();
    assert.equal(discoveries, 0);
    assert.equal(scope.flow.current.question, null);
    assert.equal(draft, "A football question");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].answer, undefined);
    assert.match(notices[0], /not configured/);
  }
});

test("actual sendAI cannot send under13, unknown or teen profiles through private transport", async () => {
  for (const age of [undefined, "under13", "13to17"] as const) {
    const h = await sending();
    h.scope.currentAgeBand.current = age;
    if (age === "13to17") await h.store.save(permissionFor(age, "allowed")!);
    h.auth.resolve({ data: { session: null } });
    await h.run("Do not send", h.service);
    assert.equal(h.calls(), 0);
  }
});

const serviceSource = ts.createSourceFile(
  "service.ts",
  readFileSync("src/coachAi/service.ts", "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
function privateTransport(scope: Record<string, unknown>) {
  const target = serviceSource.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "performServiceRequest",
  );
  assert.ok(target);
  const text = ts.transpileModule(target.getText(serviceSource), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${text};return performServiceRequest;`)(
    ...Object.values(scope),
  );
}

test("actual private transport refuses missing consent and fences withdrawal before fetch and after response", async () => {
  for (const stage of ["missing", "auth", "response"]) {
    let revision = 1,
      allowed = true,
      calls = 0;
    const auth = deferred<any>(),
      response = deferred<any>();
    const permission = {
      expectedRevision: 1,
      allowed: () => allowed,
      revision: () => revision,
    };
    const scope = {
      assertOpenAiCoachPermission,
      validPaidRequestId,
      ServiceError,
      connectedClient: { auth: { getSession: () => auth.promise } },
      assertCoachRequestIdentity: () => {},
      coachPairRevision: () => 0,
      Platform: { OS: "web" },
      COACH_DEV_ENABLED: false,
      checkedTargetResponse: (value: unknown) => value,
      readServiceResponse: async (value: any) => value.json(),
      fetch: async () => {
        calls++;
        return response.promise;
      },
    };
    const perform = privateTransport(scope);
    const result = perform(
      { ...active(), token: "synthetic-public-transport" },
      "chat",
      "{}",
      new AbortController().signal,
      true,
      { userId: null, ...(stage === "missing" ? {} : { openAiPermission: permission }) },
      "00000000-0000-4000-8000-000000000001",
    );
    if (stage === "auth") {
      allowed = false;
      revision++;
      allowed = true;
      revision++;
    }
    auth.resolve({ data: { session: null } });
    if (stage === "response") {
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(calls, 1);
      allowed = false;
      revision++;
      allowed = true;
      revision++;
      response.resolve({ ok: true, json: async () => ({ reply: "stale reply" }) });
    }
    await assert.rejects(result, /permission changed/);
    assert.equal(calls, stage === "response" ? 1 : 0);
  }
});

test("stored saved-training refusal excludes earlier saved-context replies from basic memory", async () => {
  const h = await sending({ savedAllowed: false });
  const basicScope = openAiCoachConsentScope(
    h.service,
    h.store.getSnapshot().revision,
    "adult",
  );
  h.scope.turns.push({
    id: 0,
    question: "Tell me my private saved test",
    status: "complete",
    memoryScope: `${basicScope}|saved:true`,
    answer: { source: "openai", reply: "Private saved-test answer", drillIds: [] },
  });
  h.auth.resolve({ data: { session: null } });
  await h.run("A basic question", h.service);
  assert.equal(h.calls(), 1);
  assert.deepEqual(h.bodies[0].history, []);
  assert.equal(JSON.stringify(h.bodies[0]).includes("Private saved-test answer"), false);
});

test("old basic Allow requires one updated informed consent and cannot upload expanded context", async () => {
  const old = {
    version: 1,
    provider: "openai",
    policy: "openai-coach-basic-2026-11-v1",
    ageBand: "adult",
    decision: "allowed",
    declarant: "self",
  };
  const h = await continuation({ age: "adult", stored: old });
  h.flow.queue("Existing user's question");
  await h.run(h.service);
  assert.equal(h.popup(), true);
  assert.equal(h.disclosure(), false);
  assert.deepEqual(h.sent, []);
  assert.equal(h.store.getSnapshot().record, null);
  await h.store.save(permissionFor("adult", "allowed")!);
  h.onDone("allowed");
  await Promise.all(h.pending);
  assert.deepEqual(h.sent, ["Existing user's question"]);
  assert.equal(h.scope.savedTrainingIncluded(h.service), true);
  const transport = await sending({ legacyGrant: true });
  transport.auth.resolve({ data: { session: null } });
  await transport.run("Old grant", transport.service);
  assert.equal(transport.calls(), 0);
});

test("automatic saved training requires the current grant and never overrides a stored refusal", () => {
  assert.equal(openAiCoachSavedTrainingIncluded(false), false);
  assert.equal(openAiCoachSavedTrainingIncluded(false, true), false);
  assert.equal(openAiCoachSavedTrainingIncluded(true), true);
  assert.equal(openAiCoachSavedTrainingIncluded(true, false), false);
  assert.equal(openAiCoachSavedTrainingIncluded(true, true), true);
});

test("default saved payload excludes custom and edited freeform facts plus private profile and journal data", async () => {
  const h = await sending();
  const custom = {
    ...drills[0],
    id: "custom-private-drill",
    name: "PRIVATE_NAME",
    cue: "PRIVATE_FREEFORM",
    steps: ["PRIVATE_STEP"],
  };
  const editedId = h.scope.catalog[0].id;
  h.scope.catalog[0] = {
    ...h.scope.catalog[0],
    name: "PRIVATE_EDITED_NAME",
    cue: "PRIVATE_EDITED_CUE",
  };
  h.scope.catalog.push(custom);
  h.data.customDrills = [custom];
  h.data.planCustomized = true;
  h.data.plan = [custom.id, editedId, drills[1].id];
  h.data.onboardingAnswers = {
    name: "PRIVATE_PLAYER",
    heightCm: 177,
    weightKg: 66,
    clubName: "PRIVATE_CLUB",
  };
  h.data.history[0].effort = "PRIVATE_EFFORT";
  h.data.practiceNotes = [{ id: "PRIVATE_JOURNAL", text: "PRIVATE_JOURNAL_TEXT" } as any];
  h.auth.resolve({ data: { session: null } });
  await h.run("Review training", h.service);
  assert.equal(h.calls(), 1);
  const body = h.bodies[0];
  assert.equal(JSON.stringify(body).includes("PRIVATE"), false);
  assert.equal(body.context.allowedDrillIds.includes(custom.id), false);
  assert.equal(body.context.allowedDrillIds.includes(editedId), false);
  assert.equal("currentPlan" in body.context, false);
  assert.equal(body.context.catalogScope, "authored-only");
});

test("stored saved-training refusal persists across repeated sends and auth refresh", async () => {
  const h = await sending({ savedAllowed: false });
  h.auth.resolve({ data: { session: null } });
  await h.run("First question", h.service);
  await h.run("Another question", h.service);
  assert.equal(h.calls(), 2);
  for (const body of h.bodies) assert.equal("sessionHistory" in body.context, false);
});

test("actual late pre-send usage GET cannot overwrite the newer paid result count", async () => {
  const base = {
    scope: "preview_service",
    resetAt: new Date(Date.now() + 3600000).toISOString(),
    coach: { limit: 10, used: 1, remaining: 9 },
    analysis: { limit: 2, used: 0, remaining: 2 },
  };
  const h = await sending({ reportedUsage: base });
  const old = deferred<any>();
  const refresh = compile("refreshUsage", {
    ...h.scope,
    readServiceUsage: () => old.promise,
  });
  const pending = refresh(h.service);
  h.auth.resolve({ data: { session: null } });
  await h.run("Question", h.service);
  old.resolve({ ...base, coach: { limit: 10, used: 0, remaining: 10 } });
  await pending;
  const reported = h.usageReports.filter(Boolean);
  assert.equal(reported.length, 1);
  assert.equal((reported[0] as any).value.coach.remaining, 9);
});

test("actual usage refresh ignores metadata after chat reset and optional old-server errors", async () => {
  const h = await sending();
  const old = deferred<any>();
  const refresh = compile("refreshUsage", {
    ...h.scope,
    readServiceUsage: () => old.promise,
  });
  const pending = refresh(h.service);
  h.scope.generation.current.reset();
  old.resolve({
    scope: "preview_service",
    resetAt: new Date(Date.now() + 3600000).toISOString(),
    coach: { limit: 10, used: 0, remaining: 10 },
  });
  await pending;
  assert.deepEqual(h.usageReports, []);
  const unsupported = compile("refreshUsage", {
    ...h.scope,
    readServiceUsage: async () => {
      throw new ServiceError("Not found", "not_found");
    },
  });
  await assert.doesNotReject(unsupported(h.service));
  assert.deepEqual(h.usageReports, []);
});

const teenAccount = "00000000-0000-4000-8000-000000000001";
function teenGrant(savedTrainingAllowed: boolean): GuardianCoachConsent {
  return {
    accountId: teenAccount,
    ageBand: "13to17",
    policyVersion: COACH_PERMISSION_POLICY,
    basicAllowed: true,
    savedTrainingAllowed,
    guardianStatus: "approved",
    guardianActor: "declared_parent_guardian",
    grantId: "00000000-0000-4000-8000-000000000003",
  };
}
function teenSession() {
  return {
    data: {
      session: { user: { id: teenAccount }, access_token: "synthetic-player-token" },
    },
    accountRevision: 0,
  };
}
test("actual teen account send automatically uses only the exact parent-approved saved-data scope", async () => {
  for (const saved of [false, true]) {
    const h = await sending({ age: "13to17", account: true, guardian: teenGrant(saved) });
    h.auth.resolve(teenSession());
    await h.run("A football question", h.service);
    assert.equal(h.calls(), 1);
    const body = h.bodies[0];
    assert.equal(body.consentGrantId, teenGrant(saved).grantId);
    assert.equal(body.consentPolicyVersion, COACH_PERMISSION_POLICY);
    assert.deepEqual(body.eligibility, { ageBand: "13to17" });
    assert.equal(body.includeSavedTraining, saved);
    assert.equal("sessionHistory" in body.context, saved);
    assert.equal("selfReportedTests" in body.context, saved);
  }
});

test("actual teen send rejects revoked, missing or switched-account grants before any request", async () => {
  for (const consent of [
    null,
    { ...teenGrant(false), guardianStatus: "revoked" as const },
    { ...teenGrant(false), accountId: "00000000-0000-4000-8000-000000000002" },
  ]) {
    const h = await sending({ age: "13to17", account: true, guardian: consent });
    h.auth.resolve(teenSession());
    await h.run("No unauthorized send", h.service);
    assert.equal(h.calls(), 0);
  }
});
test("replacing a guardian grant while authentication is pending cannot revive the older question", async () => {
  const h = await sending({ age: "13to17", account: true, guardian: teenGrant(false) });
  const pending = h.run("An older question", h.service);
  h.scope.guardianConsent.current = {
    ...teenGrant(false),
    grantId: "00000000-0000-4000-8000-000000000004",
  };
  h.auth.resolve(teenSession());
  await pending;
  assert.equal(h.calls(), 0);
  assert.match(h.notices[0], /permission changed/);
});

test("a failed A revocation cannot revive when account B permission overwrites the local record", async () => {
  const h = await sending({ age: "13to17", account: true, guardian: teenGrant(false) });
  await h.store.save(permissionFor("13to17", "declined", teenAccount, false)!);
  await h.store.save(
    permissionFor("13to17", "allowed", "00000000-0000-4000-8000-000000000002", false)!,
  );
  h.auth.resolve(teenSession());
  await h.run("Returning account A must wait for parent review", h.service);
  assert.equal(h.calls(), 0);
  await h.store.save(permissionFor("13to17", "allowed", teenAccount, false)!);
  await h.run("New explicit A guardian review", h.service);
  assert.equal(h.calls(), 1);
});

test("a wider server grant never overrides this device's saved-training refusal", async () => {
  const h = await sending({ age: "13to17", account: true, guardian: teenGrant(true) });
  await h.store.save(permissionFor("13to17", "allowed", teenAccount, false)!);
  h.auth.resolve(teenSession());
  await h.run("Keep saved training private", h.service);
  assert.equal(h.calls(), 1);
  assert.equal(h.bodies[0].includeSavedTraining, false);
  assert.equal("sessionHistory" in h.bodies[0].context, false);
});
