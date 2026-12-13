import test from "node:test";
import assert from "node:assert/strict";
import { createSocialConnection } from "../src/social/networkCore";
import { socialIssueKey, socialCopy } from "../src/i18n/social";

function fixture(status: number, body: unknown) {
  const requests: Array<{ url: string; body: unknown }> = [];
  let writes = 0;
  const auth = createSocialConnection({
    apiKey: "sb_publishable_synthetic",
    endpoint: "https://synthetic.example",
    read: async () => null,
    write: async () => {
      writes++;
    },
    remove: async () => {},
    send: (async (url, init) => {
      requests.push({ url: String(url), body: JSON.parse(String(init?.body ?? "{}")) });
      return new Response(JSON.stringify(body), { status });
    }) as typeof fetch,
  });
  auth.setAllowed(true);
  return { auth, requests, writes: () => writes };
}

test("resend email preserves provider throttling code and reports wait guidance in both locales", async () => {
  const h = fixture(429, {
    code: 429,
    error_code: "over_email_send_rate_limit",
    msg: "Email rate limit exceeded",
  });
  await assert.rejects(h.auth.resendVerification("synthetic@example.test"), (failure) => {
    assert.equal(
      (failure as Error & { code: string }).code,
      "over_email_send_rate_limit",
    );
    const key = socialIssueKey(failure);
    assert.equal(key, "emailRateLimited");
    assert.match(socialCopy(key, "en"), /Wait/);
    assert.match(socialCopy(key, "es"), /Espera/);
    return true;
  });
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].url, "https://synthetic.example/auth/v1/resend");
  assert.deepEqual(h.requests[0].body, {
    type: "signup",
    email: "synthetic@example.test",
  });
  assert.equal(h.writes(), 0);
  assert.equal(h.auth.getSnapshot().user, null);
});

test("signup/recovery sending failures are delivery failures, never wrong-password or requested-success", async () => {
  for (const method of ["signUp", "resetPassword"] as const) {
    const h = fixture(500, {
      code: 500,
      error_code: "unexpected_failure",
      msg: "Error sending confirmation email",
    });
    await assert.rejects(
      method === "signUp"
        ? h.auth.signUp("synthetic@example.test", "synthetic-password")
        : h.auth.resetPassword("synthetic@example.test"),
      (failure) => socialIssueKey(failure) === "emailDelivery",
    );
    assert.equal(h.requests.length, 1);
    assert.equal(h.writes(), 0);
    assert.equal(h.auth.getSnapshot().user, null);
  }
});

test("unconfirmed sign-in and request-IP throttling retain actionable categories without exposing provider diagnostics", async () => {
  const unconfirmed = fixture(400, {
    error_code: "email_not_confirmed",
    msg: "Email not confirmed",
  });
  await assert.rejects(
    unconfirmed.auth.signIn("synthetic@example.test", "synthetic-password"),
    (failure) => socialIssueKey(failure) === "emailNotConfirmed",
  );
  const limited = fixture(429, {
    error_code: "over_request_rate_limit",
    msg: "IP rate limit",
  });
  await assert.rejects(
    limited.auth.resetPassword("synthetic@example.test"),
    (failure) => socialIssueKey(failure) === "accountRateLimited",
  );
  assert.equal(
    socialIssueKey(
      Object.assign(new Error("private provider detail"), {
        code: "email_address_not_authorized",
      }),
    ),
    "emailDelivery",
  );
  assert.equal(socialIssueKey(new Error("unknown provider failure")), "authError");
});

test("successful request remains only a request, with no session and no local delivery guarantee", async () => {
  const h = fixture(200, {});
  await h.auth.resetPassword("synthetic@example.test");
  await h.auth.resendVerification("synthetic@example.test");
  assert.equal(h.requests.length, 2);
  assert.equal(h.writes(), 0);
  assert.equal(h.auth.getSnapshot().user, null);
  assert.match(socialCopy("resetSent", "en"), /requested/);
  assert.match(socialCopy("verificationSent", "en"), /requested/);
  assert.equal(socialCopy("verificationSent", "en").includes("delivered"), false);
});
