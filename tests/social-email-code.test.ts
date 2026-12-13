import test from "node:test";
import assert from "node:assert/strict";
import { createSocialConnection } from "../src/social/networkCore";
import { socialIssueKey } from "../src/i18n/social";

const email = "player@example.test";
const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email,
  email_confirmed_at: "2026-12-12T00:00:00Z",
  is_anonymous: false,
};
const credentials = {
  user,
  access_token: "synthetic-access",
  refresh_token: "synthetic-refresh",
  expires_in: 3600,
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
function fixture() {
  let time = 1000;
  let raw: string | null = null;
  let writes = 0;
  let respond = async (path: string) =>
    json(
      path.includes("/verify") || path.includes("/token")
        ? credentials
        : path.endsWith("/user")
          ? user
          : {},
    );
  let beforeWrite = async () => {};
  let removeFails = false;
  const requests: { path: string; body: any; headers: Headers }[] = [];
  const auth = createSocialConnection({
    endpoint: "https://synthetic.example",
    apiKey: "sb_publishable_synthetic",
    now: () => time,
    read: async () => raw,
    write: async (value) => {
      writes++;
      await beforeWrite();
      raw = value;
    },
    remove: async () => {
      if (removeFails) throw Error("synthetic storage failure");
      raw = null;
    },
    send: (async (url, init) => {
      const path = String(url).replace("https://synthetic.example", "");
      requests.push({
        path,
        body: JSON.parse(String(init?.body ?? "{}")),
        headers: new Headers(init?.headers),
      });
      return respond(path);
    }) as typeof fetch,
  });
  auth.setAllowed(true);
  return {
    auth,
    requests,
    raw: () => raw,
    writes: () => writes,
    advance: () => {
      time += 60001;
    },
    respond: (fn: typeof respond) => {
      respond = fn;
    },
    beforeWrite: (fn: typeof beforeWrite) => {
      beforeWrite = fn;
    },
    failRemove: () => {
      removeFails = true;
    },
  };
}

test("new and existing email start the same non-enumerating code flow, without pending identity or saved credentials", async () => {
  for (const address of ["new@example.test", "existing@example.test"]) {
    const h = fixture();
    await h.auth.requestEmailCode(` ${address.toUpperCase()} `);
    assert.deepEqual(
      h.requests.map((r) => [r.path, r.body]),
      [["/auth/v1/otp", { email: address, create_user: true }]],
    );
    assert.equal(h.auth.getSnapshot().user, null);
    assert.equal(h.raw(), null);
    assert.equal(h.writes(), 0);
    await assert.rejects(h.auth.getAiCredential(), /Sign in/);
  }
});

test("eligibility and bounded email/code validation send nothing", async () => {
  const h = fixture();
  h.auth.setAllowed(false);
  await assert.rejects(h.auth.requestEmailCode(email), /13 or older/);
  h.auth.setAllowed(true);
  for (const value of ["", "bad", "x\n@y.test", `${"x".repeat(255)}@example.test`])
    await assert.rejects(h.auth.requestEmailCode(value), /valid email/);
  await assert.rejects(h.auth.verifyEmailCode(email, "123456"), /new code/);
  assert.equal(h.requests.length, 0);
});

test("a verified code checks authoritative identity before saving a usable session", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  assert.deepEqual(await h.auth.verifyEmailCode(email, " 123456 "), {
    id: user.id,
    email,
    verified: true,
  });
  assert.deepEqual(
    h.requests.map((r) => r.path),
    ["/auth/v1/otp", "/auth/v1/verify", "/auth/v1/user"],
  );
  assert.deepEqual(h.requests[1].body, { type: "email", email, token: "123456" });
  assert.equal(h.requests[2].headers.get("Authorization"), "Bearer synthetic-access");
  assert.equal((await h.auth.getAiCredential()).userId, user.id);
  assert.ok(h.raw());
  await assert.rejects(h.auth.verifyEmailCode(email, "123456"), /new code/);
});

test("cooldown reopens the same challenge without resending; a later resend uses otp, never signup resend", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  h.auth.cancelEmailCode();
  await h.auth.requestEmailCode(email);
  assert.equal(h.requests.length, 1);
  h.advance();
  await h.auth.requestEmailCode(email);
  assert.equal(h.requests.length, 2);
  assert.ok(h.requests.every((r) => r.path === "/auth/v1/otp"));
  await h.auth.verifyEmailCode(email, "123456");
});

test("duplicate pending sends and verifies dispatch once", async () => {
  const h = fixture();
  const send = deferred<Response>();
  h.respond(async () => send.promise);
  const a = h.auth.requestEmailCode(email);
  const b = h.auth.requestEmailCode(email);
  assert.equal(h.requests.length, 1);
  send.resolve(json({}));
  await Promise.all([a, b]);
  const verify = deferred<Response>();
  h.respond(async (path) => (path.endsWith("/verify") ? verify.promise : json(user)));
  const c = h.auth.verifyEmailCode(email, "123456");
  const d = h.auth.verifyEmailCode(email, "123456");
  await assert.rejects(h.auth.verifyEmailCode(email, "654321"), /Wait/);
  verify.resolve(json(credentials));
  await Promise.all([c, d]);
  assert.equal(h.requests.filter((r) => r.path.endsWith("/verify")).length, 1);
  assert.equal(h.writes(), 2);
});

test("reopening same-email challenge fences active verification and clears its loading state", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  const late = deferred<Response>();
  h.respond(async () => late.promise);
  const old = h.auth.verifyEmailCode(email, "123456");
  assert.equal(h.auth.getSnapshot().loading, true);
  await h.auth.requestEmailCode(email);
  assert.equal(h.auth.getSnapshot().loading, false);
  late.resolve(json(credentials));
  await assert.rejects(old, /changed/);
  assert.equal(h.raw(), null);
});

test("wrong/expired code leaves guest challenge usable for a corrected attempt", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  h.respond(async () =>
    json({ error_code: "otp_expired", msg: "Token has expired or is invalid" }, 403),
  );
  await assert.rejects(
    h.auth.verifyEmailCode(email, "654321"),
    (failure) => socialIssueKey(failure) === "invalidCode",
  );
  assert.equal(h.raw(), null);
  assert.equal(h.auth.getSnapshot().user, null);
  h.respond(async (path) => json(path.endsWith("/user") ? user : credentials));
  await h.auth.verifyEmailCode(email, "123456");
  assert.equal(h.auth.getSnapshot().user?.verified, true);
});

test("send throttling is actionable and cooldown avoids another upload; delivery failure never creates challenge", async () => {
  for (const [status, code] of [
    [429, "over_email_send_rate_limit"],
    [500, "unexpected_failure"],
  ] as const) {
    const h = fixture();
    h.respond(async () =>
      json({ error_code: code, msg: "Error sending confirmation email" }, status),
    );
    await assert.rejects(h.auth.requestEmailCode(email));
    await assert.rejects(h.auth.verifyEmailCode(email, "123456"), /new code/);
    if (status === 429) {
      await assert.rejects(
        h.auth.requestEmailCode(email),
        (failure: any) => failure.retryAfterSeconds === 60,
      );
      assert.equal(h.requests.length, 1);
    }
    assert.equal(h.raw(), null);
  }
});

test("failed resend retains the previously issued challenge", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  h.advance();
  h.respond(async () => json({ error_code: "over_email_send_rate_limit" }, 429));
  await assert.rejects(h.auth.requestEmailCode(email));
  h.respond(async (path) => json(path.endsWith("/user") ? user : credentials));
  await h.auth.verifyEmailCode(email, "123456");
  assert.ok(h.raw());
});

test("resend intent invalidates older verification even if resend fails; prior code remains usable", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  const late = deferred<Response>();
  h.respond(async () => late.promise);
  const old = h.auth.verifyEmailCode(email, "123456");
  h.advance();
  h.respond(async () => json({ error_code: "over_email_send_rate_limit" }, 429));
  await assert.rejects(h.auth.requestEmailCode(email));
  late.resolve(json(credentials));
  await assert.rejects(old, /changed/);
  assert.equal(h.raw(), null);
  h.respond(async (path) => json(path.endsWith("/user") ? user : credentials));
  await h.auth.verifyEmailCode(email, "0123456789");
  assert.equal(
    h.requests.filter((r) => r.path.endsWith("/verify")).at(-1)?.body.token,
    "0123456789",
  );
  assert.ok(h.raw());
});

test("partial/unverified/mismatched/anonymous server responses never establish a session", async () => {
  for (const result of [
    {},
    { ...credentials, refresh_token: undefined },
    { ...credentials, expires_in: 0 },
  ]) {
    const h = fixture();
    await h.auth.requestEmailCode(email);
    h.respond(async () => json(result));
    await assert.rejects(h.auth.verifyEmailCode(email, "123456"));
    assert.equal(h.raw(), null);
    assert.equal(h.auth.getSnapshot().user, null);
  }
  for (const value of [
    { ...user, email: "other@example.test" },
    { ...user, id: "different" },
    { ...user, email_confirmed_at: null },
    { ...user, email_confirmed_at: "   " },
    { ...user, is_anonymous: undefined },
    { ...user, is_anonymous: null },
    { ...user, is_anonymous: true },
  ]) {
    const h = fixture();
    await h.auth.requestEmailCode(email);
    h.respond(async (path) => json(path.endsWith("/user") ? value : credentials));
    await assert.rejects(h.auth.verifyEmailCode(email, "123456"), /verify your account/);
    assert.equal(h.raw(), null);
    assert.equal(h.auth.getSnapshot().user, null);
  }
});

test("Back/cancel, age gate and signout fence pending verification without a late saved session", async () => {
  for (const transition of ["cancel", "signout", "age"] as const) {
    const h = fixture();
    await h.auth.requestEmailCode(email);
    const late = deferred<Response>();
    h.respond(async () => late.promise);
    const result = h.auth.verifyEmailCode(email, "123456");
    if (transition === "cancel") h.auth.cancelEmailCode();
    if (transition === "signout") await h.auth.signOut();
    if (transition === "age") h.auth.setAllowed(false);
    late.resolve(json(credentials));
    await assert.rejects(result);
    assert.equal(h.raw(), null);
    assert.equal(h.auth.getSnapshot().user, null);
  }
});

test("changing email fences old send and old code; cancelling tentative storage rolls credentials back", async () => {
  const h = fixture();
  const late = deferred<Response>();
  h.respond(async () => late.promise);
  const old = h.auth.requestEmailCode(email);
  h.respond(async () => json({}));
  await h.auth.requestEmailCode("other@example.test");
  late.resolve(json({}));
  await assert.rejects(old, /changed/);
  await assert.rejects(h.auth.verifyEmailCode(email, "123456"), /new code/);

  const f = fixture();
  await f.auth.requestEmailCode(email);
  const writing = deferred<void>();
  const began = deferred<void>();
  f.beforeWrite(async () => {
    began.resolve();
    await writing.promise;
  });
  const result = f.auth.verifyEmailCode(email, "123456");
  await began.promise;
  f.auth.cancelEmailCode();
  writing.resolve();
  await assert.rejects(result, /changed/);
  assert.equal(f.raw(), null);
  assert.equal(f.auth.getSnapshot().user, null);
});

test("cancelled code verification preserves an already signed-in legitimate account", async () => {
  const h = fixture();
  await h.auth.signIn(email, "synthetic-password");
  const original = h.raw();
  await h.auth.requestEmailCode("other@example.test");
  const late = deferred<Response>();
  h.respond(async () => late.promise);
  const result = h.auth.verifyEmailCode("other@example.test", "123456");
  h.auth.cancelEmailCode();
  late.resolve(json(credentials));
  await assert.rejects(result, /changed/);
  assert.equal(h.raw(), original);
  assert.equal(h.auth.getSnapshot().user?.id, user.id);
});

async function hydrate(raw: string | null) {
  const auth = createSocialConnection({
    endpoint: "https://synthetic.example",
    apiKey: "sb_publishable_synthetic",
    now: () => 1000,
    read: async () => raw,
    write: async () => {},
    remove: async () => {},
    send: (async () => json(user)) as typeof fetch,
  });
  auth.setAllowed(true);
  await auth.refresh();
  return auth;
}

test("cancelled tentative write with failed cleanup cannot hydrate candidate credentials", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  const began = deferred<void>(),
    writing = deferred<void>();
  h.beforeWrite(async () => {
    began.resolve();
    await writing.promise;
  });
  const result = h.auth.verifyEmailCode(email, "123456");
  await began.promise;
  assert.equal(h.auth.cancelEmailCode(), "cancelled");
  h.failRemove();
  writing.resolve();
  await assert.rejects(result, /changed/);
  assert.deepEqual(JSON.parse(h.raw()!), { pendingEmailCode: true, previous: null });
  const restored = await hydrate(h.raw());
  assert.equal(restored.getSnapshot().user, null);
  await assert.rejects(restored.getAiCredential(), /Sign in/);
});

test("pending envelope restores prior legitimate account when cancelled replacement cleanup fails", async () => {
  const h = fixture();
  await h.auth.signIn(email, "synthetic-password");
  const other = {
    ...user,
    id: "22222222-2222-4222-8222-222222222222",
    email: "other@example.test",
  };
  await h.auth.requestEmailCode(other.email);
  h.respond(async (path) =>
    json(path.endsWith("/user") ? other : { ...credentials, user: other }),
  );
  const began = deferred<void>(),
    writing = deferred<void>();
  let attempt = 0;
  h.beforeWrite(async () => {
    if (++attempt === 1) {
      began.resolve();
      await writing.promise;
    } else throw Error("synthetic cleanup failure");
  });
  const result = h.auth.verifyEmailCode(other.email, "123456");
  await began.promise;
  h.auth.cancelEmailCode();
  writing.resolve();
  await assert.rejects(result, /changed/);
  assert.equal(h.auth.getSnapshot().user?.id, user.id);
  const restored = await hydrate(h.raw());
  assert.equal((await restored.getAiCredential()).userId, user.id);
});

test("unhydrated stored account survives cancelled code staging and a fresh connection reload", async () => {
  const stored = {
    user: { id: user.id, email, verified: true },
    idToken: "prior-access",
    refreshToken: "prior-refresh",
    expiresAt: 3601000,
  };
  let raw = JSON.stringify(stored);
  const writing = deferred<void>(),
    began = deferred<void>();
  const other = {
    ...user,
    id: "22222222-2222-4222-8222-222222222222",
    email: "other@example.test",
  };
  let writes = 0;
  const auth = createSocialConnection({
    endpoint: "https://synthetic.example",
    apiKey: "sb_publishable_synthetic",
    now: () => 1000,
    read: async () => raw,
    write: async (value) => {
      if (++writes === 1) {
        began.resolve();
        await writing.promise;
        raw = value;
      } else throw Error("synthetic cleanup failure");
    },
    remove: async () => {
      throw Error("synthetic cleanup failure");
    },
    send: (async (url) =>
      json(
        String(url).endsWith("/otp")
          ? {}
          : String(url).endsWith("/user")
            ? other
            : { ...credentials, user: other },
      )) as typeof fetch,
  });
  auth.setAllowed(true);
  assert.equal(auth.getSnapshot().user, null);
  await auth.requestEmailCode(other.email);
  const result = auth.verifyEmailCode(other.email, "123456");
  await began.promise;
  assert.equal(auth.cancelEmailCode(), "cancelled");
  writing.resolve();
  await assert.rejects(result, /changed/);
  assert.deepEqual(JSON.parse(raw).previous, stored);
  assert.equal((await (await hydrate(raw)).getAiCredential()).userId, user.id);
});

test("after explicit acceptance late Back cannot cancel committed auth", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  const accepted = deferred<void>(),
    commit = deferred<void>();
  let attempt = 0;
  h.beforeWrite(async () => {
    if (++attempt === 2) {
      accepted.resolve();
      await commit.promise;
    }
  });
  const result = h.auth.verifyEmailCode(email, "123456");
  await accepted.promise;
  assert.equal(h.auth.getSnapshot().user?.verified, true);
  assert.equal(h.auth.cancelEmailCode(), "accepted");
  commit.resolve();
  assert.equal((await result).id, user.id);
  assert.equal(h.auth.cancelEmailCode(), "idle");
  assert.equal(h.auth.getSnapshot().sessionPersistenceIssue, false);
  assert.equal((await hydrate(h.raw())).getSnapshot().user?.id, user.id);
});

test("accepted final-write failure keeps live auth and reports persistence honestly without reusing consumed code", async () => {
  const h = fixture();
  await h.auth.requestEmailCode(email);
  let attempt = 0;
  h.beforeWrite(async () => {
    if (++attempt === 2) throw Error("synthetic durability failure");
  });
  assert.equal((await h.auth.verifyEmailCode(email, "123456")).id, user.id);
  assert.equal((await h.auth.getAiCredential()).userId, user.id);
  assert.equal(h.auth.getSnapshot().sessionPersistenceIssue, true);
  await assert.rejects(h.auth.verifyEmailCode(email, "123456"), /new code/);
  assert.equal((await hydrate(h.raw())).getSnapshot().user, null);
  h.beforeWrite(async () => {});
  await h.auth.refresh();
  assert.equal(h.auth.getSnapshot().sessionPersistenceIssue, false);
});
