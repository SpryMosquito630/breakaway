import assert from "node:assert/strict";
import test from "node:test";
import { createCoachGuestIdentity } from "../src/coachAi/hostedCoachIdentityCore";
import { requestHostedCoach } from "../src/coachAi/hostedCoachTransport";
import { readHostedCoachConfig } from "../src/config/hostedCoach";
import { stableHostedCoachRequest } from "../src/coachAi/hostedCoachRequest";
import {
  CoachIdentityError,
  coachReconnectAvailable,
} from "../src/coachAi/hostedCoachFailure";
import {
  hostedCoachAccess,
  hostedCoachBody,
} from "../src/coachAi/hostedCoachEligibility";
import { coachConsentKey } from "../src/coachAi/serviceResponse";
import { discoverHostedCoach } from "../src/coachAi/hostedCoachDiscovery";

const apiKey = "AIza" + "a".repeat(35);
const projectId = "coach-test-project";
const reply = {
  localId: "guest-one",
  idToken: "i".repeat(100),
  refreshToken: "r".repeat(100),
  expiresIn: "3600",
};
test("Reconnect is available only for structured identity/auth/persistence failures", async () => {
  for (const code of [
    "chat_quota",
    "ai_quota",
    "quota_exceeded",
    "provider_timeout",
    "provider_unavailable",
    "busy",
    "account_changed",
  ])
    assert.equal(coachReconnectAvailable({ code, message: "Reconnect Coach" }), false);
  assert.equal(coachReconnectAvailable(new Error("Reconnect Coach")), false);
  assert.equal(
    coachReconnectAvailable(Object.assign(new Error("aborted"), { name: "AbortError" })),
    false,
  );
  assert.equal(coachReconnectAvailable({ code: "auth_required" }), true);
  assert.equal(
    coachReconnectAvailable(new CoachIdentityError("coach_identity_storage", "locked")),
    true,
  );
  const corrupt = setup(async () => {
    throw Error("must not send");
  }, "{}");
  await assert.rejects(corrupt.client.get(corrupt.client.scope()), (error) =>
    coachReconnectAvailable(error),
  );
  const expired = setup(
    async () =>
      Response.json({ error: { message: "INVALID_REFRESH_TOKEN" } }, { status: 400 }),
    JSON.stringify({ userId: reply.localId, refreshToken: reply.refreshToken }),
  );
  await assert.rejects(expired.client.get(expired.client.scope()), (error) =>
    coachReconnectAvailable(error),
  );
  const network = setup(async () => {
    throw Error("network unavailable");
  });
  await assert.rejects(
    network.client.get(network.client.scope()),
    (error) => !coachReconnectAvailable(error),
  );
  const throttled = setup(async () =>
    Response.json({ error: { message: "TOO_MANY_ATTEMPTS_TRY_LATER" } }, { status: 429 }),
  );
  await assert.rejects(
    throttled.client.get(throttled.client.scope()),
    (error) => !coachReconnectAvailable(error),
  );
});
test("retry preserves its UUID/payload only under the same account and sharing consent", () => {
  const first = stableHostedCoachRequest(
    undefined,
    "account-one|saved:true",
    "original-with-training",
    () => "id-one",
  );
  assert.equal(
    stableHostedCoachRequest(first, first.scope, "changed-plan", () => "wrong"),
    first,
  );
  const another = stableHostedCoachRequest(
    first,
    "account-two|saved:false",
    "preferences-only",
    () => "id-two",
  );
  assert.equal(another.id, "id-two");
  assert.equal(another.body, "preferences-only");
  assert.notEqual(
    stableHostedCoachRequest(
      first,
      "account-one|saved:false",
      "preferences-only",
      () => "id-three",
    ).id,
    first.id,
  );
});
function setup(send: typeof fetch, readValue: string | null = null) {
  let stored = readValue;
  let now = 0;
  const client = createCoachGuestIdentity({
    apiKey,
    projectId,
    send,
    read: async () => stored,
    write: async (value) => {
      stored = value;
    },
    remove: async () => {
      stored = null;
    },
    now: () => now,
  });
  return {
    client,
    stored: () => stored,
    advance: () => {
      now += 3600000;
    },
  };
}
test("hosted Coach config fails closed and permits only configured HTTPS public origins", () => {
  assert.equal(
    readHostedCoachConfig("true", "http://localhost:8086", apiKey, projectId),
    null,
  );
  assert.equal(
    readHostedCoachConfig(
      "true",
      "https://coach.example.com",
      "provider-secret",
      projectId,
    ),
    null,
  );
  assert.equal(
    readHostedCoachConfig("false", "https://coach.example.com", apiKey, projectId),
    null,
  );
  assert.equal(
    readHostedCoachConfig("true", "https://coach.example.com", apiKey, projectId)?.base,
    "https://coach.example.com",
  );
});
test("guest auth is lazy, singleflight, refreshes same UID, and persists no ID token", async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const state = setup(async (url, init) => {
    requests.push({ url: String(url), init });
    return Response.json(
      requests.length === 1
        ? reply
        : {
            user_id: reply.localId,
            id_token: "j".repeat(100),
            refresh_token: "s".repeat(100),
            expires_in: "3600",
            project_id: "467843664681",
          },
    );
  });
  assert.equal(requests.length, 0);
  const scope = state.client.scope();
  const values = await Promise.all([state.client.get(scope), state.client.get(scope)]);
  assert.equal(requests.length, 1);
  assert.equal(values[0].userId, values[1].userId);
  assert.deepEqual(JSON.parse(state.stored()!), {
    userId: reply.localId,
    refreshToken: reply.refreshToken,
  });
  state.advance();
  assert.equal((await state.client.get(scope)).idToken, "j".repeat(100));
  assert.match(requests[1].url, /^https:\/\/securetoken.googleapis.com\/v1\/token/);
  assert.match(String(requests[1].init?.body), /^grant_type=refresh_token/);
  assert.equal(requests[0].init?.redirect, "error");
});
test("refresh failures do not create another anonymous account or discard stored identity", async () => {
  let count = 0;
  const saved = JSON.stringify({
    userId: reply.localId,
    refreshToken: reply.refreshToken,
  });
  const { client, stored } = setup(async (url) => {
    count++;
    assert.match(String(url), /securetoken/);
    return Response.json({ error: { message: "USER_DISABLED" } }, { status: 400 });
  }, saved);
  await assert.rejects(client.get(client.scope()), /could not verify/);
  await assert.rejects(client.get(client.scope()), /could not verify/);
  assert.equal(count, 2);
  assert.equal(stored(), saved);
});
test("reset fences pending signup, blocks outbound identity and removes late credentials", async () => {
  let release!: (value: Response) => void;
  const { client, stored } = setup(
    () =>
      new Promise<Response>((resolve) => {
        release = resolve;
      }),
  );
  const oldScope = client.scope();
  const pending = client.get(oldScope);
  await new Promise((resolve) => setImmediate(resolve));
  const reset = client.reset();
  await assert.rejects(client.get(client.scope()), /connection changed/);
  release(Response.json(reply));
  await assert.rejects(pending, /connection changed/);
  await reset;
  assert.equal(stored(), null);
  await assert.rejects(client.get(oldScope), /connection changed/);
});
test("refresh cannot change UID and malformed storage cannot bootstrap replacement", async () => {
  const saved = JSON.stringify({
    userId: reply.localId,
    refreshToken: reply.refreshToken,
  });
  const state = setup(
    async () =>
      Response.json({
        user_id: "another",
        refresh_token: reply.refreshToken,
        id_token: reply.idToken,
        expires_in: "3600",
      }),
    saved,
  );
  await assert.rejects(
    state.client.get(state.client.scope()),
    /invalid device connection/,
  );
  const broken = setup(async () => {
    throw Error("must not send");
  }, "{}");
  await assert.rejects(broken.client.get(broken.client.scope()), /could not restore/);
});
test("explicit Coach reconnect repairs corrupt credentials while preserving all training data", async () => {
  const training = JSON.stringify({
    plan: ["wall-passing"],
    sessions: ["practice"],
    tests: [12],
  });
  const storage = new Map([
    ["training", training],
    ["coach-identity", "{}"],
  ]);
  let sends = 0;
  const client = createCoachGuestIdentity({
    apiKey,
    projectId,
    read: async () => storage.get("coach-identity") ?? null,
    write: async (value) => {
      storage.set("coach-identity", value);
    },
    remove: async () => {
      storage.delete("coach-identity");
    },
    send: async () => {
      sends++;
      return Response.json(reply);
    },
  });
  const oldScope = client.scope();
  await assert.rejects(client.get(oldScope), /Reconnect Coach/);
  assert.equal(sends, 0);
  await client.reset();
  assert.equal(storage.get("training"), training);
  assert.notEqual(client.scope(), oldScope);
  await assert.rejects(client.get(oldScope), /connection changed/);
  assert.equal((await client.get(client.scope())).userId, reply.localId);
  assert.equal(sends, 1);
  assert.equal(storage.get("training"), training);
});
test("write failure requires explicit Coach recovery and rejects oversized ID tokens", async () => {
  let failWrite = true;
  let sends = 0;
  const client = createCoachGuestIdentity({
    apiKey,
    projectId,
    read: async () => null,
    write: async () => {
      if (failWrite) throw Error("locked");
    },
    remove: async () => {},
    send: async () => {
      sends++;
      return Response.json(reply);
    },
  });
  await assert.rejects(client.get(client.scope()), /could not save/);
  await assert.rejects(client.get(client.scope()), /Reconnect Coach/);
  assert.equal(sends, 1);
  failWrite = false;
  await client.reset();
  await client.get(client.scope());
  assert.equal(sends, 2);
  const oversized = setup(async () =>
    Response.json({ ...reply, idToken: "i".repeat(8193) }),
  );
  await assert.rejects(
    oversized.client.get(oversized.client.scope()),
    /invalid device connection/,
  );
});
test("hosted chat sends only Firebase credentials after identity and never sends after cancellation/reset", async () => {
  const controller = new AbortController();
  let scope = "scope-one";
  let sent = 0;
  const options = {
    base: "https://coach.example.com",
    body: hostedCoachBody({ message: "What is a first touch?", context: {} }, "adult"),
    signal: controller.signal,
    requestId: "12345678-1234-4123-8123-123456789012",
    expectedScope: scope,
    currentScope: () => scope,
    currentAgeBand: () => "adult" as const,
    currentPermission: () => true,
    currentPermissionRevision: () => 0,
    identity: async () => ({ userId: "guest-one", idToken: "firebase-id" }),
    send: (async (url, init) => {
      sent++;
      assert.equal(String(url), "https://coach.example.com/chat");
      assert.deepEqual(init?.headers, {
        "Content-Type": "application/json",
        Authorization: "Bearer firebase-id",
        "X-Request-ID": "12345678-1234-4123-8123-123456789012",
      });
      assert.equal(init?.redirect, "error");
      return Response.json({
        source: "gemini",
        reply: "A first touch controls the ball.",
        drillIds: [],
      });
    }) as typeof fetch,
  };
  assert.equal((await requestHostedCoach<{ source: string }>(options)).source, "gemini");
  scope = "reset";
  await assert.rejects(requestHostedCoach(options), /connection changed/);
  scope = options.expectedScope;
  controller.abort();
  await assert.rejects(requestHostedCoach(options), { name: "AbortError" });
  assert.equal(sent, 1);
});
test("hosted eligibility denies unknown and minors before any identity/network operation", async () => {
  let authCalls = 0;
  let requests = 0;
  for (const age of [undefined, "under13", "13to17"] as const) {
    assert.equal(hostedCoachAccess(age).allowed, false);
    assert.throws(() => hostedCoachBody({ message: "practice", context: {} }, age));
    await assert.rejects(
      requestHostedCoach({
        base: "https://coach.example.com",
        body: hostedCoachBody({ message: "practice", context: {} }, "adult"),
        signal: new AbortController().signal,
        requestId: "12345678-1234-4123-8123-123456789012",
        expectedScope: "scope",
        currentScope: () => "scope",
        currentAgeBand: () => age,
        currentPermission: () => true,
        currentPermissionRevision: () => 0,
        identity: async () => {
          authCalls++;
          return { userId: "guest", idToken: "token" };
        },
        send: async () => {
          requests++;
          return Response.json({});
        },
      }),
      (error) =>
        Boolean(
          error &&
          typeof error === "object" &&
          "code" in error &&
          ["age_required", "age_restricted"].includes(String(error.code)),
        ),
    );
  }
  assert.equal(authCalls, 0);
  assert.equal(requests, 0);
});
test("age change while auth is pending fences dispatch and age eligibility stays out of provider context", async () => {
  let age: "adult" | "under13" = "adult";
  let sent = false;
  const body = hostedCoachBody(
    { message: "practice", context: { position: "Midfielder", goal: "Passing" } },
    age,
  );
  const parsed = JSON.parse(body);
  assert.deepEqual(parsed.eligibility, { ageBand: "adult" });
  assert.equal("eligibility" in parsed.context, false);
  assert.equal("ageBand" in parsed.context, false);
  await assert.rejects(
    requestHostedCoach({
      base: "https://coach.example.com",
      body,
      signal: new AbortController().signal,
      requestId: "12345678-1234-4123-8123-123456789012",
      expectedScope: "scope",
      currentScope: () => "scope",
      currentAgeBand: () => age,
      currentPermission: () => true,
      currentPermissionRevision: () => 0,
      identity: async () => {
        age = "under13";
        return { userId: "guest", idToken: "token" };
      },
      send: async () => {
        sent = true;
        return Response.json({});
      },
    }),
    /age range/,
  );
  assert.equal(sent, false);
});
test("age policy invalidates hosted sharing scope without changing private preview consent", () => {
  const service = {
    base: "https://coach.example.com",
    chatProvider: "openai",
    coachIdentity: "scope",
  };
  assert.notEqual(
    coachConsentKey({ ...service, hostedCoach: true, hostedAgeBand: "adult" }),
    coachConsentKey({ ...service, hostedCoach: true }),
  );
  assert.equal(
    coachConsentKey(service),
    coachConsentKey({ ...service, hostedAgeBand: "under13" }),
  );
});
test("hosted discovery makes no request for unknown/minor ages and requires reviewed policy and bounded daily limit", async () => {
  let requests = 0;
  const health = {
    hosted: true,
    authentication: "firebase",
    chatAvailable: true,
    chatGuestAllowed: true,
    chatProvider: "openai",
    chatMemoryAvailable: true,
    chatEligibility: "adult-self-declared",
    chatMinimumAge: 18,
    chatLimits: { userDaily: 10 },
  };
  const send: typeof fetch = async () => {
    requests++;
    return Response.json(health);
  };
  for (const age of [undefined, "under13", "13to17"] as const)
    assert.equal(
      await discoverHostedCoach("https://coach.example.com", age, undefined, send),
      null,
    );
  assert.equal(requests, 0);
  const discovered = await discoverHostedCoach(
    "https://coach.example.com",
    "adult",
    undefined,
    send,
  );
  assert.equal(discovered?.chatProvider, "openai");
  assert.equal(discovered?.chatUserDailyLimit, 10);
  assert.equal(discovered?.chatPairRequired, false);
  for (const patch of [
    { chatAvailable: false },
    { chatProvider: "unknown" },
    { chatEligibility: undefined },
    { chatMinimumAge: 13 },
    { chatLimits: { userDaily: 100 } },
  ])
    assert.equal(
      await discoverHostedCoach(
        "https://coach.example.com",
        "adult",
        undefined,
        async () => Response.json({ ...health, ...patch }),
      ),
      null,
    );
});
