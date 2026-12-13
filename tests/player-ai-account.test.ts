import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createSocialConnection } from "../src/social/networkCore";
import { socialAgeAllowed } from "../src/social/networkConfig";
import { createPlayerAiAccount } from "../src/coachAi/playerAccountCore";
import {
  permissionFor,
  adultCoachPermission,
  restoreCoachPermission,
  permissionMatches,
} from "../src/coachAi/permission";
import { openAiCoachBasicAllowed } from "../src/coachAi/openAiCoachConsent";
import {
  ServiceError,
  assertCoachRequestIdentity,
  readServiceResponse,
} from "../src/coachAi/serviceResponse";
import { validPaidRequestId } from "../src/coachAi/usage";
import { shotReviewProvider, shotDisclosureKey } from "../src/domain/shotDisclosure";
const a = "11111111-1111-4111-8111-111111111111",
  b = "22222222-2222-4222-8222-222222222222";
const user = (id = a) => ({
  id,
  email: "synthetic@example.test",
  email_confirmed_at: "2026-12-01T00:00:00Z",
  is_anonymous: false,
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
function connection(
  options: {
    expired?: boolean;
    userInfo?: () => Promise<unknown>;
    tokenResponse?: () => Promise<unknown>;
  } = {},
) {
  let clock = 1000,
    raw: string | null = JSON.stringify({
      user: { id: a, email: "synthetic@example.test", verified: true },
      idToken: "synthetic-old-access",
      refreshToken: "synthetic-old-refresh",
      expiresAt: options.expired ? 0 : 100000,
    });
  let refreshes = 0,
    reads = 0;
  const writes: string[] = [];
  const auth = createSocialConnection({
    apiKey: "sb_publishable_synthetic",
    endpoint: "https://synthetic.example",
    now: () => clock,
    read: async () => {
      reads++;
      return raw;
    },
    write: async (value) => {
      writes.push(value);
      raw = value;
    },
    remove: async () => {
      raw = null;
    },
    send: (async (url) => {
      const path = String(url);
      let value: unknown;
      if (path.includes("refresh_token")) {
        refreshes++;
        value = options.tokenResponse
          ? await options.tokenResponse()
          : {
              user: user(),
              access_token: "synthetic-new-access",
              refresh_token: "synthetic-new-refresh",
              expires_in: 3600,
            };
      } else if (path.endsWith("/user"))
        value = options.userInfo ? await options.userInfo() : user();
      else value = { ok: true };
      return new Response(JSON.stringify(value), { status: 200 });
    }) as typeof fetch,
  });
  auth.setAllowed(true);
  return {
    auth,
    refreshes: () => refreshes,
    reads: () => reads,
    raw: () => raw,
    writes,
    advance: (value: number) => {
      clock = value;
    },
  };
}

test("League and AI share one existing player refresh and storage hydration flight", async () => {
  const h = connection({ expired: true });
  const ai = createPlayerAiAccount(h.auth);
  const [one, two] = await Promise.all([
    ai(),
    ai(),
    h.auth.call("synthetic", {}),
    h.auth.refresh(),
  ]);
  assert.equal(h.refreshes(), 1);
  assert.equal(h.reads(), 1);
  assert.equal(one.data.session.access_token, "synthetic-new-access");
  assert.equal(two.data.session.user.id, a);
  assert.equal(JSON.parse(h.raw()!).idToken, "synthetic-new-access");
  assert.equal(h.auth.getSnapshot().user?.id, a);
});

test("late background user-info refresh never overwrites a newly rotated token", async () => {
  const info = deferred<unknown>();
  const h = connection({ userInfo: () => info.promise });
  await h.auth.getAiCredential();
  const refresh = h.auth.refresh();
  await Promise.resolve();
  await Promise.resolve();
  h.advance(200000);
  const ai = await h.auth.getAiCredential();
  assert.equal(ai.accessToken, "synthetic-new-access");
  info.resolve(user());
  await refresh;
  assert.equal(JSON.parse(h.raw()!).idToken, "synthetic-new-access");
  assert.equal((await h.auth.getAiCredential()).accessToken, "synthetic-new-access");
});

test("sign-out revokes an in-flight refresh without restoring its tokens", async () => {
  const pending = deferred<unknown>();
  const h = connection({ expired: true, tokenResponse: () => pending.promise });
  const ai = createPlayerAiAccount(h.auth);
  const request = ai();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await h.auth.signOut();
  pending.resolve({
    user: user(),
    access_token: "synthetic-new-access",
    refresh_token: "synthetic-new-refresh",
    expires_in: 3600,
  });
  await assert.rejects(
    request,
    (error) =>
      error instanceof ServiceError &&
      ["account_changed", "auth_required"].includes(error.code ?? ""),
  );
  assert.equal(h.raw(), null);
  assert.equal(h.auth.getSnapshot().user, null);
});

test("guest/unverified accounts cannot produce AI credentials and HTML outage errors stay concise", async () => {
  const guest = createSocialConnection({
    apiKey: "synthetic",
    endpoint: "https://synthetic.example",
    read: async () => null,
    write: async () => {},
    remove: async () => {},
    send: async () => {
      throw Error("No auth network expected");
    },
  });
  guest.setAllowed(true);
  await assert.rejects(
    createPlayerAiAccount(guest)(),
    (error) => error instanceof ServiceError && error.code === "auth_required",
  );
  const unavailable = createPlayerAiAccount({
    getRevision: () => 1,
    getAiCredential: async () => {
      throw new SyntaxError("<html>provider detail</html>");
    },
  });
  await assert.rejects(
    unavailable(),
    (error) =>
      error instanceof ServiceError &&
      error.code === "auth_unavailable" &&
      !error.message.includes("html"),
  );
  const html = createSocialConnection({
    apiKey: "synthetic",
    endpoint: "https://synthetic.example",
    read: async () => null,
    write: async () => {},
    remove: async () => {},
    send: async () => new Response("<!DOCTYPE html>", { status: 526 }),
  });
  html.setAllowed(true);
  await assert.rejects(
    html.signIn("synthetic@example.test", "synthetic-password"),
    /temporarily unavailable/,
  );
});

test("account A permission never authorizes B or pre-login grants; prior refusal stays withdrawn", () => {
  const grant = permissionFor("adult", "allowed", a)!;
  assert.equal(adultCoachPermission(grant, "adult", a), true);
  assert.equal(adultCoachPermission(grant, "adult", b), false);
  assert.equal(
    adultCoachPermission(permissionFor("adult", "allowed"), "adult", a),
    false,
  );
  assert.equal(
    openAiCoachBasicAllowed(
      "openai",
      { record: grant, ready: true, error: false },
      "adult",
      b,
    ),
    false,
  );
  assert.equal(permissionMatches(permissionFor("adult", "declined"), "adult", a), true);
  assert.deepEqual(restoreCoachPermission(grant), grant);
  assert.equal(restoreCoachPermission({ ...grant, accountId: "not-an-account" }), null);
});

const source = ts.createSourceFile(
  "service.ts",
  readFileSync("src/coachAi/service.ts", "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
function compile(name: string, scope: Record<string, unknown>) {
  const node = source.statements.find(
    (item): item is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(item) && item.name?.text === name,
  );
  assert.ok(node);
  const script = ts.transpileModule(node.getText(source).replace(/^export /, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${script};return ${name};`)(
    ...Object.values(scope),
  );
}

test("account-mode paid dispatch uses only the real player bearer and pins prepared account/revision", async () => {
  for (const who of ["same", "other", "signed-out-same-user"]) {
    const packets: any[] = [];
    let sdk = 0,
      pairs = 0;
    const scope = {
      validPaidRequestId,
      ServiceError,
      shotReviewProvider,
      connectedClient: {
        auth: {
          getSession: async () => {
            sdk++;
            throw Error("Wrong login source");
          },
        },
      },
      getPlayerAiSession: async () => ({
        data: {
          session: {
            user: { id: who === "other" ? b : a },
            access_token: "synthetic-player-token",
          },
        },
        accountRevision: who === "signed-out-same-user" ? 2 : 1,
      }),
      COACH_DEV_ENABLED: true,
      coachPairRevision: () => 0,
      readCoachPair: async () => {
        pairs++;
        return null;
      },
      assertCoachRequestIdentity,
      Platform: { OS: "web" },
      fetch: async (_url: string, init: unknown) => {
        packets.push(init);
        return new Response(JSON.stringify({ ok: true }));
      },
      checkedTargetResponse: (value: unknown) => value,
      readServiceResponse,
    };
    const run = compile("performServiceRequest", scope);
    const pending = run(
      {
        base: "https://synthetic.example",
        token: "synthetic-engine-token",
        accountRequired: true,
        accountUserId: a,
        accountRevision: 1,
        shotReviewAvailable: true,
        shotReviewProvider: "gemini",
        chatPairToken: "old-private-pair",
        chatPairExpiresAt: Date.now() + 10000,
      },
      "shot-review",
      new FormData(),
      new AbortController().signal,
      false,
      undefined,
      "00000000-0000-4000-8000-000000000001",
    );
    if (who === "same") {
      await pending;
      assert.equal(packets[0].headers["X-User-Token"], "synthetic-player-token");
      assert.equal(packets[0].headers["X-Coach-Pair"], undefined);
    } else
      await assert.rejects(
        pending,
        (error) => error instanceof ServiceError && error.code === "account_changed",
      );
    assert.equal(sdk, 0);
    assert.equal(pairs, 0);
  }
});

test("account-mode guest has no SDK, pairing or paid fallback; review preparation requests account sign-in", async () => {
  let sdk = 0,
    pairs = 0,
    calls = 0;
  const scope = {
    validPaidRequestId,
    ServiceError,
    shotReviewProvider,
    connectedClient: {
      auth: {
        getSession: async () => {
          sdk++;
          return null;
        },
      },
    },
    getPlayerAiSession: async () => {
      throw new ServiceError("Sign in", "auth_required");
    },
    COACH_DEV_ENABLED: true,
    coachPairRevision: () => 0,
    readCoachPair: async () => {
      pairs++;
      return null;
    },
    assertCoachRequestIdentity,
    Platform: { OS: "web" },
    fetch: async () => {
      calls++;
      return new Response("{}");
    },
  };
  await assert.rejects(
    compile("performServiceRequest", scope)(
      {
        base: "https://synthetic.example",
        token: "synthetic",
        accountRequired: true,
        shotReviewAvailable: true,
        shotReviewProvider: "gemini",
      },
      "shot-review",
      new FormData(),
      new AbortController().signal,
      false,
      undefined,
      "00000000-0000-4000-8000-000000000001",
    ),
    (error) => error instanceof ServiceError && error.code === "auth_required",
  );
  const prep = await compile("prepareShotReview", scope)(
    { accountRequired: true, shotReviewAvailable: true, shotReviewProvider: "gemini" },
    new AbortController().signal,
  );
  assert.equal(prep.status, "account_required");
  assert.equal(sdk + pairs + calls, 0);
});

test("analysis approval and operation scope distinguish account A/B and sign-out/re-sign-in", () => {
  const base = {
    base: "https://synthetic.example",
    accountRequired: true,
    accountUserId: a,
    accountRevision: 1,
    shotReviewAvailable: true,
    shotReviewProvider: "gemini",
  };
  assert.notEqual(
    shotDisclosureKey(base, null),
    shotDisclosureKey({ ...base, accountUserId: b }, null),
  );
  assert.notEqual(
    shotDisclosureKey(base, null),
    shotDisclosureKey({ ...base, accountRevision: 2 }, null),
  );
});

test("actual Coach account transition clears A transcript and usage but preserves a guest's first-login draft", () => {
  const coach = ts.createSourceFile(
    "Coach.tsx",
    readFileSync("src/screens/Coach.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let callback: ts.ArrowFunction | undefined;
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(coach) === "useEffect" &&
      node.arguments[0] &&
      ts.isArrowFunction(node.arguments[0]) &&
      node.arguments[0].getText(coach).includes("lastPlayerAccount.current")
    )
      callback = node.arguments[0];
    ts.forEachChild(node, visit);
  };
  visit(coach);
  assert.ok(callback);
  for (const from of [a, null]) {
    let transcript = ["old message"],
      draft = "pending draft",
      usage: unknown = "old count",
      aborted = 0;
    const ref = (value: unknown) => ({ current: value });
    const scope = {
      lastPlayerAccount: ref({ id: from, revision: 1 }),
      playerAccount: { userId: b, revision: 2 },
      service: from ? null : { accountRequired: true },
      accountConversation: ref(true),
      setSignInRequired: () => {},
      busy: false,
      checking: false,
      awaitingReply: false,
      generation: ref({ reset: () => {} }),
      previousPermission: ref(true),
      previousPermissionRevision: ref(1),
      coachPermissionStore: { getSnapshot: () => ({ revision: 2 }) },
      request: ref({
        abort: () => {
          aborted++;
        },
      }),
      usageRequest: ref({
        abort: () => {
          aborted++;
        },
      }),
      usageSequence: ref(0),
      setUsage: (value: unknown) => {
        usage = value;
      },
      flow: ref({ reset: () => {} }),
      guardianConsent: ref("old grant"),
      savedConsent: ref("old choice"),
      savedChoiceScope: ref("old choice"),
      setShareSaved: () => {},
      setBusy: () => {},
      setChecking: () => {},
      setAwaitingReply: () => {},
      setPermissionPopup: () => {},
      setDisclosure: () => {},
      setPairing: () => {},
      paidRequestActive: ref(false),
      setService: () => {},
      setTurns: (value: string[]) => {
        transcript = value;
      },
      setMessage: (value: string) => {
        draft = value;
      },
      activeTurn: ref(1),
      activeQuestion: ref("old question"),
      hostedRequests: ref(new Map()),
      markTurn: () => {},
      accountText: { changed: "changed" },
    };
    const script = ts.transpileModule(`const effect=${callback.getText(coach)};`, {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    new Function(...Object.keys(scope), `${script};effect();`)(...Object.values(scope));
    assert.equal(usage, null);
    assert.equal(aborted, 2);
    assert.equal(scope.savedConsent.current, null);
    assert.equal(scope.previousPermission.current, false);
    assert.deepEqual(transcript, from ? [] : ["old message"]);
    assert.equal(draft, from ? "" : "pending draft");
  }
});

test("account recovery actions use the existing SocialAccount screen and never trigger a send", () => {
  const coach = readFileSync("src/screens/Coach.tsx", "utf8"),
    analysis = readFileSync("src/screens/ShotAnalysis.tsx", "utf8");
  assert.match(
    coach,
    /label=\{accountText.signIn\}[\s\S]{0,150}onPress=\{openPlayerSignIn\}/,
  );
  const screen = ts.createSourceFile(
    "Coach.tsx",
    coach,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let handler: ts.FunctionDeclaration | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === "openPlayerSignIn")
      handler = node;
    ts.forEachChild(node, visit);
  };
  visit(screen);
  assert.ok(handler);
  const routes: string[] = [];
  const unexpectedSend = () =>
    assert.fail("Account recovery must not send or authenticate");
  const scope = {
    mounted: { current: true },
    socialAgeAllowed,
    currentAgeBand: { current: "adult" },
    signInOpening: { current: false },
    navigation: { navigate: (route: string) => routes.push(route) },
    send: unexpectedSend,
    sendAI: unexpectedSend,
    requestService: unexpectedSend,
    getPlayerAiSession: unexpectedSend,
  };
  const script = ts.transpileModule(handler.getText(screen), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const openSignIn = new Function(
    ...Object.keys(scope),
    `${script}; return openPlayerSignIn;`,
  )(...Object.values(scope));
  openSignIn();
  openSignIn();
  assert.deepEqual(routes, ["SocialAccount"]);
  assert.match(
    analysis,
    /onSignIn=\{\(\) => navigation\?\.navigate\("SocialAccount"\)\}/,
  );
  assert.equal(
    readFileSync("src/coachAi/playerAccount.ts", "utf8").includes("connectedClient"),
    false,
  );
});

test("actual permission effect respects A refusal without applying it to account B", () => {
  const coach = ts.createSourceFile(
    "Coach.tsx",
    readFileSync("src/screens/Coach.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let callback: ts.ArrowFunction | undefined;
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(coach) === "useEffect" &&
      node.arguments[0] &&
      ts.isArrowFunction(node.arguments[0]) &&
      node.arguments[0].getText(coach).includes("cancelForPermissionChange(")
    )
      callback = node.arguments[0];
    ts.forEachChild(node, visit);
  };
  visit(coach);
  assert.ok(callback);
  for (const owner of [a, b, undefined]) {
    const modes: string[] = [];
    const scope = {
      currentMode: { current: "auto" },
      HOSTED_COACH_REQUESTED: false,
      service: { accountRequired: true, chatProvider: "openai", coachIdentity: b },
      coachPermissionStore: { allowed: () => false },
      data: { profile: { ageBand: "adult" } },
      previousPermission: { current: false },
      previousPermissionRevision: { current: 1 },
      permission: {
        record: permissionFor("adult", "declined", owner),
        revision: 1,
        action: "load",
      },
      cancelForPermissionChange: () => false,
      busy: false,
      awaitingReply: false,
      explicitOnline: { current: false },
      permissionMatches,
      setMode: (mode: string) => {
        modes.push(mode);
      },
    };
    const script = ts.transpileModule(`const effect=${callback.getText(coach)};`, {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    new Function(...Object.keys(scope), `${script};effect();`)(...Object.values(scope));
    assert.deepEqual(modes, owner === a ? [] : ["auto"]);
  }
});
