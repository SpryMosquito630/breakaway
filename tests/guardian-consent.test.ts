import assert from "node:assert/strict";
import test from "node:test";
import {
  coachAccountAgeAllowed,
  createGuardianConsentClient,
  guardianCoachAllowed,
  guardianLocalPermissionAllowed,
  guardianServiceSupported,
  pendingAdultDeclaration,
  pendingGuardianDeclaration,
  persistDeclaredGuardianConsent,
  readGuardianCoachConsent,
  type GuardianCoachConsent,
} from "../src/coachAi/guardianConsent";
import {
  COACH_PERMISSION_POLICY,
  adultCoachPermission,
  createCoachPermissionStore,
  permissionFor,
  restoreCoachPermission,
} from "../src/coachAi/permission";

const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const grant = "00000000-0000-4000-8000-000000000003";
function status(
  approved = true,
  savedTrainingAllowed = false,
): Omit<GuardianCoachConsent, "accountId"> {
  return {
    ageBand: "13to17" as const,
    policyVersion: COACH_PERMISSION_POLICY,
    basicAllowed: approved,
    savedTrainingAllowed,
    guardianStatus: approved ? ("approved" as const) : ("none" as const),
    guardianActor: approved ? ("declared_parent_guardian" as const) : null,
    grantId: approved ? grant : null,
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function harness(send: typeof fetch) {
  let revision = 0,
    accountId = a;
  const client = createGuardianConsentClient({
    base: "https://synthetic.example",
    apiKey: "synthetic-public-key",
    credential: async () => ({
      userId: accountId,
      revision,
      accessToken: `synthetic-${accountId}`,
    }),
    revision: () => revision,
    send,
  });
  return {
    client,
    change: () => {
      revision++;
      accountId = b;
    },
  };
}

test("current teen declaration attaches once; legacy, bound, refused or revoked records never attach", () => {
  const initial = readGuardianCoachConsent(status(false), a);
  const fresh = permissionFor("13to17", "allowed", undefined, false)!;
  assert.equal(pendingGuardianDeclaration(fresh, initial), true);
  for (const record of [
    permissionFor("13to17", "declined"),
    permissionFor("13to17", "allowed", a),
    permissionFor("adult", "allowed"),
  ])
    assert.equal(pendingGuardianDeclaration(record, initial), false);
  const legacy = { ...fresh };
  delete legacy.guardianDeclarationVersion;
  assert.equal(restoreCoachPermission(legacy), null);
  assert.equal(pendingGuardianDeclaration(legacy, initial), false);
  assert.equal(
    pendingGuardianDeclaration(fresh, {
      ...initial,
      guardianStatus: "revoked",
      grantId: grant,
    }),
    false,
  );
  assert.equal(
    guardianCoachAllowed({ ...initial, ...status(), accountId: a }, b, "13to17"),
    false,
  );
  for (const age of [undefined, "under13"] as const) {
    assert.equal(coachAccountAgeAllowed(age), false);
    assert.equal(
      guardianCoachAllowed({ ...initial, ...status(), accountId: a }, a, age),
      false,
    );
  }
});

test("fresh adult declaration can bind once without broadening old consent or saved-data scope", () => {
  const fresh = permissionFor("adult", "allowed", undefined, false)!;
  assert.equal(pendingAdultDeclaration(fresh), true);
  assert.equal(
    pendingAdultDeclaration(permissionFor("adult", "allowed", a, false)),
    false,
  );
  const legacy = { ...fresh };
  delete legacy.coachDeclarationVersion;
  delete legacy.savedTrainingAllowed;
  const restored = restoreCoachPermission(legacy)!;
  assert.equal(adultCoachPermission(restored, "adult"), true);
  assert.equal(restored.savedTrainingAllowed, true);
  assert.equal(pendingAdultDeclaration(restored), false);
  assert.equal(restoreCoachPermission(fresh)?.savedTrainingAllowed, false);
});

test("remote status fails closed on unknown policy, malformed scope, or missing teen grant", () => {
  for (const value of [
    null,
    { ...status(), policyVersion: "old" },
    { ...status(), savedTrainingAllowed: "true" },
    { ...status(), grantId: null },
    { ...status(), guardianActor: null },
  ])
    assert.throws(() => readGuardianCoachConsent(value, a));
  assert.equal(
    guardianCoachAllowed(readGuardianCoachConsent(status(), a), a, "13to17"),
    true,
  );
});

test("guardian API sends only explicit policy and scope with the authenticated account bearer", async () => {
  const calls: Array<{ url: string; body: any; token: string }> = [];
  const h = harness(async (url, init) => {
    calls.push({
      url: String(url),
      body: JSON.parse(String(init?.body)),
      token: (init!.headers as any).Authorization,
    });
    assert.equal(init?.redirect, "error");
    return Response.json(status());
  });
  await h.client.registerAge("13to17", a);
  const operation = await h.client.declareWithRollback(false, a);
  assert.equal(operation.consent.savedTrainingAllowed, false);
  assert.deepEqual(
    calls.map((row) => row.body),
    [
      { p_age_band: "13to17" },
      {
        p_policy_version: COACH_PERMISSION_POLICY,
        p_include_saved_training: false,
        p_guardian_attestation: true,
      },
    ],
  );
  assert.ok(calls.every((row) => row.token === `Bearer synthetic-${a}`));
  assert.equal(JSON.stringify(calls).includes("birth"), false);
});

test("missing server feature and rejected status never invent authorization or leak diagnostics", async () => {
  const h = harness(
    async () => new Response("PRIVATE_SERVER_DIAGNOSTIC", { status: 404 }),
  );
  await assert.rejects(
    h.client.status(),
    (error: any) =>
      error.code === "guardian_unavailable" && !error.message.includes("PRIVATE"),
  );
});

test("status received after an account change cannot authorize the new account", async () => {
  const waiting = deferred<Response>();
  const h = harness(() => waiting.promise);
  const pending = h.client.status();
  await Promise.resolve();
  h.change();
  waiting.resolve(Response.json(status()));
  await assert.rejects(pending, (error: any) => error.code === "account_changed");
});

test("late declaration after account A to B change rolls back only with the original A bearer", async () => {
  const waiting = deferred<Response>();
  const tokens: string[] = [];
  const h = harness(async (url, init) => {
    tokens.push((init!.headers as any).Authorization);
    if (String(url).endsWith("coach_declare_guardian_consent")) return waiting.promise;
    assert.ok(String(url).endsWith("coach_revoke_guardian_consent"));
    assert.deepEqual(JSON.parse(String(init?.body)), { p_grant_id: grant });
    return Response.json({ ...status(false), guardianStatus: "revoked", grantId: grant });
  });
  const pending = h.client.declareWithRollback(false, a);
  await Promise.resolve();
  h.change();
  waiting.resolve(Response.json(status()));
  await assert.rejects(pending, (error: any) => error.code === "account_changed");
  assert.deepEqual(tokens, [`Bearer synthetic-${a}`, `Bearer synthetic-${a}`]);
});

test("local decline during declaration rolls back instead of saving or accepting late permission", async () => {
  const waiting = deferred<Response>();
  let revoked = 0;
  const h = harness(async (url) => {
    if (String(url).endsWith("coach_declare_guardian_consent")) return waiting.promise;
    revoked++;
    return Response.json({ ...status(false), guardianStatus: "revoked", grantId: grant });
  });
  const store = createCoachPermissionStore({
    read: async () => null,
    write: async () => {},
    remove: async () => {},
  });
  await store.load();
  const pending = persistDeclaredGuardianConsent(h.client, store, {
    accountId: a,
    includeSavedTraining: false,
    current: () => true,
  });
  await Promise.resolve();
  await store.save(permissionFor("13to17", "declined", a, false)!);
  waiting.resolve(Response.json(status()));
  await assert.rejects(pending, /Review parent permission/);
  assert.equal(revoked, 1);
  assert.equal(store.getSnapshot().record?.decision, "declined");
});

test("failed local persistence compensates the account grant and never returns approval", async () => {
  let revoked = 0;
  const h = harness(async (url) => {
    if (String(url).endsWith("coach_revoke_guardian_consent")) revoked++;
    return Response.json(status());
  });
  const store = createCoachPermissionStore({
    read: async () => null,
    write: async () => {
      throw Error("storage unavailable");
    },
    remove: async () => {},
  });
  await store.load();
  await assert.rejects(
    persistDeclaredGuardianConsent(h.client, store, {
      accountId: a,
      includeSavedTraining: false,
      current: () => true,
    }),
    /could not be saved/,
  );
  assert.equal(revoked, 1);
  assert.equal(store.getSnapshot().record, null);
});

test("a successful declared grant binds exact account, declaration revision and saved scope", async () => {
  const h = harness(async () => Response.json(status(true, false)));
  const store = createCoachPermissionStore({
    read: async () => null,
    write: async () => {},
    remove: async () => {},
  });
  await store.load();
  const result = await persistDeclaredGuardianConsent(h.client, store, {
    accountId: a,
    includeSavedTraining: false,
    current: () => true,
  });
  assert.equal(result.grantId, grant);
  assert.equal(store.getSnapshot().record?.accountId, a);
  assert.equal(store.getSnapshot().record?.savedTrainingAllowed, false);
  assert.equal(
    store.allowed("13to17", a),
    false,
    "a local declaration still does not become adult permission",
  );
});

test("expected account checks precede age registration and declaration writes", async () => {
  let writes = 0;
  const h = harness(async () => {
    writes++;
    return Response.json(status());
  });
  h.change();
  await assert.rejects(
    h.client.registerAge("13to17", a),
    (error: any) => error.code === "account_changed",
  );
  await assert.rejects(
    h.client.declareWithRollback(false, a),
    (error: any) => error.code === "account_changed",
  );
  await assert.rejects(
    h.client.revokeCurrent(a),
    (error: any) => error.code === "account_changed",
  );
  assert.equal(writes, 0);
});
test("withdrawal stays on original account A even if account B signs in while status is pending", async () => {
  const waiting = deferred<Response>();
  const tokens: string[] = [];
  const h = harness(async (url, init) => {
    tokens.push((init!.headers as any).Authorization);
    return String(url).endsWith("coach_consent_status")
      ? waiting.promise
      : Response.json({ ...status(false), guardianStatus: "revoked", grantId: grant });
  });
  const pending = h.client.revokeCurrent(a);
  await Promise.resolve();
  h.change();
  waiting.resolve(Response.json(status()));
  await pending;
  assert.deepEqual(tokens, [`Bearer synthetic-${a}`, `Bearer synthetic-${a}`]);
});
test("a saved local refusal vetoes an old remote grant after a failed revocation", async () => {
  let raw: string | null = null;
  const store = createCoachPermissionStore({
    read: async () => raw,
    write: async (value) => {
      raw = value;
    },
    remove: async () => {
      raw = null;
    },
  });
  await store.load();
  await store.save(permissionFor("13to17", "declined", a, false)!);
  assert.equal(guardianLocalPermissionAllowed(store.getSnapshot(), a), false);
  const reopened = createCoachPermissionStore({
    read: async () => raw,
    write: async () => {},
    remove: async () => {},
  });
  await reopened.load();
  assert.equal(guardianLocalPermissionAllowed(reopened.getSnapshot(), a), false);
  assert.equal(guardianLocalPermissionAllowed(reopened.getSnapshot(), b), false);
  await reopened.save(permissionFor("13to17", "allowed", a, false)!);
  assert.equal(guardianLocalPermissionAllowed(reopened.getSnapshot(), a), true);
});
test("both local and remote failure cannot invent durable revocation", async () => {
  const store = createCoachPermissionStore({
    read: async () => null,
    write: async () => {
      throw Error("unavailable");
    },
    remove: async () => {},
  });
  await store.load();
  assert.equal(await store.save(permissionFor("13to17", "declined", a, false)!), false);
  assert.equal(guardianLocalPermissionAllowed(store.getSnapshot(), a), false);
  assert.equal(store.getSnapshot().error, true);
});
test("only the exact new account-server capability can advertise teen consent enforcement", () => {
  const value = {
    chatAuthentication: "account",
    chatConsentPolicyVersion: COACH_PERMISSION_POLICY,
    chatGuardianConsent: "declared-parent-account-v1",
  };
  assert.equal(guardianServiceSupported(value), true);
  for (const older of [
    {},
    { ...value, chatAuthentication: "paired_development" },
    { ...value, chatConsentPolicyVersion: "old" },
    { ...value, chatGuardianConsent: undefined },
  ])
    assert.equal(guardianServiceSupported(older), false);
});

test("returning to account A after B approval never revives A's failed withdrawal", async () => {
  let raw: string | null = null;
  const store = createCoachPermissionStore({
    read: async () => raw,
    write: async (value) => {
      raw = value;
    },
    remove: async () => {
      raw = null;
    },
  });
  await store.load();
  assert.equal(guardianLocalPermissionAllowed(store.getSnapshot(), a), false);
  await store.save(permissionFor("13to17", "declined", a, false)!);
  await store.save(permissionFor("13to17", "allowed", b, false)!);
  assert.equal(guardianLocalPermissionAllowed(store.getSnapshot(), b), true);
  assert.equal(guardianLocalPermissionAllowed(store.getSnapshot(), a), false);
  const reopened = createCoachPermissionStore({
    read: async () => raw,
    write: async () => {},
    remove: async () => {},
  });
  await reopened.load();
  assert.equal(guardianLocalPermissionAllowed(reopened.getSnapshot(), a), false);
  await reopened.save(permissionFor("13to17", "allowed", a, false)!);
  assert.equal(guardianLocalPermissionAllowed(reopened.getSnapshot(), a), true);
});
