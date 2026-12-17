import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { readAIUsage, validPaidRequestId } from "../src/coachAi/usage";
import { aiUsagePresentation } from "../src/i18n/aiUsage";
import { requestHostedAnalysis } from "../src/coachAi/hostedTransport";
import { requestHostedCoach } from "../src/coachAi/hostedCoachTransport";
import { readHostedServiceUsage } from "../src/coachAi/usageTransport";
import {
  readServiceResponse,
  ServiceError,
  assertCoachRequestIdentity,
} from "../src/coachAi/serviceResponse";
import { assertOpenAiCoachPermission } from "../src/coachAi/openAiCoachConsent";
import { shotReviewProvider } from "../src/domain/shotDisclosure";
import { stableHostedCoachRequest } from "../src/coachAi/hostedCoachRequest";
import { createHostedOperationIds } from "../src/coachAi/hostedOperations";
const uuid = "00000000-0000-4000-8000-000000000001";
const usage = () => ({
  scope: "preview_service" as const,
  resetAt: new Date(Date.now() + 3600000).toISOString(),
  coach: { limit: 10, used: 1, remaining: 9 },
  analysis: { limit: 2, used: 0, remaining: 2 },
});

test("optional authenticated usage accepts canonical counters and rejects invented, malformed or expired counts", () => {
  assert.equal(readAIUsage({ available: true, aiLimits: { coachDaily: 10 } }), null);
  assert.equal(readAIUsage({}), null);
  const snapshot = usage();
  assert.deepEqual(readAIUsage({ usage: snapshot }), snapshot);
  for (const invalid of [
    { ...usage(), scope: "device" },
    { ...usage(), resetAt: "invalid" },
    { ...usage(), resetAt: new Date(Date.now() - 1).toISOString() },
    { ...usage(), coach: { limit: 10, used: 1, remaining: 10 } },
    { ...usage(), analysis: { limit: 2, used: -1, remaining: 3 } },
  ])
    assert.equal(readAIUsage(invalid), null);
  const partial = {
    scope: "firebase_uid",
    resetAt: usage().resetAt,
    analysis: { limit: 2, used: 1, remaining: 1 },
  };
  assert.equal(readAIUsage(partial)?.coach, undefined);
});

test("compact remaining labels distinguish shared preview, verified account and anonymous connection; reset expires", () => {
  const value = usage();
  assert.equal(
    aiUsagePresentation(value, "coach", "en")?.text,
    "Shared preview · 9 messages left",
  );
  assert.equal(
    aiUsagePresentation({ ...value, scope: "verified_account" }, "analysis", "en")?.text,
    "Your account · 2 analyses left",
  );
  assert.equal(
    aiUsagePresentation({ ...value, scope: "firebase_uid" }, "analysis", "es")?.text,
    "Esta conexión · 2 análisis restantes",
  );
  assert.match(
    aiUsagePresentation(value, "coach", "en")!.accessibilityLabel,
    /Resets .*UTC/,
  );
  assert.equal(
    aiUsagePresentation(value, "coach", "en", Date.parse(value.resetAt)),
    null,
  );
  assert.equal(
    aiUsagePresentation(
      { ...value, sharedSafety: { limit: 12, used: 12, remaining: 0 } },
      "analysis",
      "en",
    )?.text,
    "Shared preview · 0 analyses left",
  );
});

test("owner analysis metadata represents no personal cap and still shows the shared safety allowance", () => {
  const value = {
    ...usage(),
    scope: "verified_account" as const,
    analysis: { limit: null, used: 3, remaining: null, unlimited: true as const },
    sharedSafety: { limit: 50, used: 5, remaining: 45 },
  };
  assert.deepEqual(readAIUsage(value), value);
  assert.equal(
    aiUsagePresentation(value, "analysis", "en")?.text,
    "Your account · Unlimited analyses · 45 shared requests left today",
  );
  assert.equal(
    aiUsagePresentation(value, "analysis", "es")?.text,
    "Tu cuenta · Análisis ilimitados · 45 solicitudes compartidas restantes hoy",
  );
  assert.match(
    aiUsagePresentation(
      { ...value, sharedSafety: { limit: 50, used: 50, remaining: 0 } },
      "analysis",
      "en",
    )!.text,
    /Unlimited analyses · 0 shared requests left today/,
  );
  assert.equal(
    aiUsagePresentation(value, "coach", "en")?.text,
    "Your account · 9 messages left",
  );
  for (const invalid of [
    { ...value, scope: "preview_service" },
    { ...value, scope: "firebase_uid" },
    { ...value, analysis: { ...value.analysis, unlimited: false } },
    { ...value, analysis: { ...value.analysis, limit: 2 } },
    { ...value, analysis: { ...value.analysis, remaining: 47 } },
    { ...value, coach: value.analysis },
    { ...value, sharedSafety: value.analysis },
    { ...value, analysis: { limit: 2, remaining: 2, used: 0, unlimited: true } },
  ])
    assert.equal(readAIUsage(invalid), null);
});

test("server errors preserve valid usage; missing or invalid metadata cannot fabricate remaining usage", async () => {
  await assert.rejects(
    readServiceResponse({
      ok: false,
      json: async () => ({
        error: { code: "ai_quota", message: "Daily limit" },
        usage: usage(),
      }),
    }),
    (error) =>
      error instanceof ServiceError &&
      error.code === "ai_quota" &&
      error.usage?.coach?.remaining === 9,
  );
  await assert.rejects(
    readServiceResponse({
      ok: false,
      json: async () => ({ error: { code: "not_found", message: "Old service" } }),
    }),
    (error) => error instanceof ServiceError && error.usage === undefined,
  );
  assert.deepEqual(
    await readServiceResponse({ ok: true, json: async () => ({ source: "gemini" }) }),
    { source: "gemini" },
  );
});

const serviceSource = ts.createSourceFile(
  "service.ts",
  readFileSync("src/coachAi/service.ts", "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
function transport(send: typeof fetch, overrides: Record<string, unknown> = {}) {
  const target = serviceSource.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "performServiceRequest",
  );
  assert.ok(target);
  const script = ts.transpileModule(target.getText(serviceSource), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const scope = {
    validPaidRequestId,
    ServiceError,
    assertOpenAiCoachPermission,
    Platform: { OS: "web" },
    connectedClient: null,
    coachPairRevision: () => 0,
    readCoachPair: async () => ({
      base: "https://synthetic.example/api/replay",
      token: "p".repeat(43),
      expiresAt: Date.now() + 3600000,
    }),
    assertCoachRequestIdentity,
    COACH_DEV_ENABLED: true,
    shotReviewProvider,
    readServiceResponse,
    checkedTargetResponse: (value: unknown) => value,
    fetch: send,
    ...overrides,
  };
  return new Function(...Object.keys(scope), `${script};return performServiceRequest;`)(
    ...Object.values(scope),
  );
}

test("paid local chat/review require and forward UUIDv4, while authenticated usage GET has no paid ID or body", async () => {
  const requests: Array<{ url: string; options: any }> = [];
  const run = transport((async (url: RequestInfo | URL, options?: RequestInit) => {
    requests.push({ url: String(url), options });
    return { ok: true, json: async () => ({ usage: usage() }) };
  }) as unknown as typeof fetch);
  const service = {
    base: "https://synthetic.example/api/replay",
    token: "synthetic-bearer",
    chatProvider: "gemini",
    shotReviewAvailable: true,
    shotReviewProvider: "gemini",
    chatPairToken: "p".repeat(43),
    chatPairExpiresAt: Date.now() + 3600000,
  };
  for (const path of ["chat", "shot-review", "food", "coach"]) {
    await assert.rejects(
      run(service, path, "original-body", new AbortController().signal, false),
      /original request ID/,
    );
    await run(
      service,
      path,
      "original-body",
      new AbortController().signal,
      false,
      undefined,
      uuid,
    );
  }
  assert.equal(requests.length, 4);
  for (const request of requests) {
    assert.equal(request.options.headers["X-Request-ID"], uuid);
    assert.equal(request.options.headers["X-Coach-Pair"], service.chatPairToken);
    assert.equal(request.options.body, "original-body");
    assert.equal(request.options.redirect, "error");
  }
  await run(service, "usage", "", new AbortController().signal, false);
  const get = requests[4];
  assert.equal(get.options.method, "GET");
  assert.equal("body" in get.options, false);
  assert.equal(get.options.headers["X-Coach-Pair"], service.chatPairToken);
  assert.equal(get.options.headers["X-Request-ID"], undefined);
});

test("manual retry retains original ID and body, while clip/provider/selection/connection changes have distinct IDs", () => {
  const first = stableHostedCoachRequest(
    undefined,
    "authorized-scope",
    "original",
    () => uuid,
  );
  const retry = stableHostedCoachRequest(
    first,
    "authorized-scope",
    "changed-current-data",
    () => {
      throw Error("Retry must reuse ID");
    },
  );
  assert.equal(retry, first);
  assert.equal(retry.body, "original");
  let id = 0;
  const operation = createHostedOperationIds(() => `id-${++id}`);
  assert.equal(
    operation("clip", "shot-review", "provider-a|pair:1|target:a"),
    operation("clip", "shot-review", "provider-a|pair:1|target:a"),
  );
  assert.notEqual(
    operation("clip", "shot-review", "provider-a|pair:1|target:a"),
    operation("clip", "shot-review", "provider-b|pair:1|target:a"),
  );
  assert.notEqual(
    operation("clip", "shot-review", "provider-b|pair:1|target:a"),
    operation("clip", "shot-review", "provider-b|pair:2|target:a"),
  );
});

test("hosted usage GET uses exact Firebase/AppCheck identity with no local credential or provider dispatch", async () => {
  let request: any;
  const result = await readHostedServiceUsage({
    base: "https://synthetic.example",
    feature: "analysis",
    signal: new AbortController().signal,
    identity: async () => ({
      userId: "uid",
      idToken: "synthetic-firebase",
      appCheckToken: "synthetic-app-check",
    }),
    revalidateIdentity: true,
    send: (async (url: RequestInfo | URL, options?: RequestInit) => {
      request = { url, options };
      return { ok: true, json: async () => ({ usage: usage() }) };
    }) as unknown as typeof fetch,
  });
  assert.equal(result?.analysis?.remaining, 2);
  assert.equal(request.url, "https://synthetic.example/usage?feature=analysis");
  assert.deepEqual(request.options.headers, {
    Authorization: "Bearer synthetic-firebase",
    "X-Firebase-AppCheck": "synthetic-app-check",
  });
  assert.equal(request.options.method, "GET");
  assert.equal("body" in request.options, false);
});

test("hosted usage refuses stale connection during auth and aborts before metadata transfer", async () => {
  let current = true,
    calls = 0;
  await assert.rejects(
    readHostedServiceUsage({
      base: "https://synthetic.example",
      feature: "coach",
      signal: new AbortController().signal,
      assertCurrent: () => {
        if (!current) throw Error("Changed");
      },
      identity: async () => {
        current = false;
        return { userId: "uid", idToken: "synthetic" };
      },
      send: (async () => {
        calls++;
        return { ok: true, json: async () => ({ usage: usage() }) };
      }) as unknown as typeof fetch,
    }),
    /Changed/,
  );
  assert.equal(calls, 0);
  const signal = new AbortController();
  signal.abort();
  await assert.rejects(
    readHostedServiceUsage({
      base: "https://synthetic.example",
      feature: "coach",
      signal: signal.signal,
      identity: async () => ({ userId: "uid", idToken: "synthetic" }),
      send: (async () => {
        calls++;
        return { ok: true, json: async () => ({ usage: usage() }) };
      }) as unknown as typeof fetch,
    }),
    /Stopped/,
  );
  assert.equal(calls, 0);
});

test("local usage adapter captures missing caller identity and rejects account or pair changes during response", async () => {
  const declaration = serviceSource.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "readServiceUsage",
  );
  assert.ok(declaration);
  const script = ts.transpileModule(
    declaration.getText(serviceSource).replace(/^export /, ""),
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  for (const changed of ["account", "pair", "none"]) {
    let user = "original",
      revision = 1;
    let resolve!: (value: unknown) => void;
    const response = new Promise((done) => {
      resolve = done;
    });
    let expected: any;
    const service = {
      base: "https://synthetic.example",
      chatPairToken: "synthetic-pair",
    };
    const scope = {
      Platform: { OS: "web" },
      fetch: () => {},
      expoFetch: () => {},
      COACH_DEV_ENABLED: true,
      ServiceError,
      readAIUsage,
      coachPairRevision: () => revision,
      connectedClient: {
        auth: { getSession: async () => ({ data: { session: { user: { id: user } } } }) },
      },
      readCoachPair: async () => ({ token: "synthetic-pair" }),
      performServiceRequest: async (
        _service: unknown,
        _path: string,
        _body: unknown,
        _signal: AbortSignal,
        _json: boolean,
        identity: unknown,
      ) => {
        expected = identity;
        return response;
      },
      assertCoachRequestIdentity: (identity: any, actual: any) => {
        if (
          identity.userId !== actual.userId ||
          identity.pairRevision !== actual.pairRevision
        )
          throw Error("Changed usage identity");
      },
    };
    const read = new Function(
      ...Object.keys(scope),
      `${script};return readServiceUsage;`,
    )(...Object.values(scope));
    const result = read(service, new AbortController().signal);
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(expected.userId, "original");
    assert.equal(expected.pairRevision, 1);
    if (changed === "account") user = "replacement";
    if (changed === "pair") revision++;
    resolve({ usage: usage() });
    if (changed === "none") assert.equal((await result).coach.remaining, 9);
    else await assert.rejects(result, /Changed usage identity/);
  }
});

test("paid local success and error metadata never crosses an account or pair change during JSON", async () => {
  for (const changed of ["account", "pair"])
    for (const ok of [true, false]) {
      let user = "original",
        revision = 0;
      const pair = {
        base: "https://synthetic.example/api/replay",
        token: "p".repeat(43),
        expiresAt: Date.now() + 3600000,
      };
      const run = transport(
        (async () => ({
          ok,
          json: async () => {
            if (changed === "account") user = "replacement";
            else revision++;
            return { usage: usage(), error: { code: "ai_quota", message: "Limit" } };
          },
        })) as unknown as typeof fetch,
        {
          connectedClient: {
            auth: {
              getSession: async () => ({ data: { session: { user: { id: user } } } }),
            },
          },
          coachPairRevision: () => revision,
          readCoachPair: async () => pair,
        },
      );
      await assert.rejects(
        run(
          {
            base: pair.base,
            token: "synthetic",
            chatProvider: "gemini",
            chatPairToken: pair.token,
            chatPairExpiresAt: pair.expiresAt,
          },
          "chat",
          "{}",
          new AbortController().signal,
          false,
          undefined,
          uuid,
        ),
        (error) =>
          error instanceof ServiceError &&
          error.code === (changed === "account" ? "account_changed" : "pair_changed") &&
          error.usage === undefined,
      );
    }
});

test("hosted paid success and error metadata stay fenced by current UID, permission and scope", async () => {
  for (const ok of [true, false]) {
    let uid = "original";
    await assert.rejects(
      requestHostedAnalysis({
        base: "https://synthetic.example",
        path: "shot-review",
        body: new FormData(),
        requestId: uuid,
        signal: new AbortController().signal,
        identity: async () => ({
          userId: uid,
          idToken: "synthetic",
          appCheckToken: "synthetic",
        }),
        send: (async () => ({
          ok,
          json: async () => {
            uid = "replacement";
            return { usage: usage(), error: { code: "ai_quota", message: "Limit" } };
          },
        })) as unknown as typeof fetch,
      }),
      (error) =>
        error instanceof ServiceError &&
        error.code === "account_changed" &&
        error.usage === undefined,
    );
    let revision = 1;
    await assert.rejects(
      requestHostedCoach({
        base: "https://synthetic.example",
        body: JSON.stringify({ eligibility: { ageBand: "adult" } }),
        requestId: uuid,
        signal: new AbortController().signal,
        expectedScope: "scope",
        currentScope: () => "scope",
        currentAgeBand: () => "adult",
        currentPermission: () => true,
        currentPermissionRevision: () => revision,
        identity: async () => ({ userId: "uid", idToken: "synthetic" }),
        send: (async () => ({
          ok,
          json: async () => {
            revision++;
            return { usage: usage(), error: { code: "ai_quota", message: "Limit" } };
          },
        })) as unknown as typeof fetch,
      }),
      (error) =>
        error instanceof ServiceError &&
        error.code === "permission_required" &&
        error.usage === undefined,
    );
  }
});
