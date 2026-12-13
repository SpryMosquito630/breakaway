import { coachAccountAgeAllowed } from "../src/coachAi/guardianConsent";
import { guardianCoachCopy } from "../src/i18n/guardianCoach";
import { hostedCoachAccess } from "../src/coachAi/hostedCoachEligibility";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { ChatGeneration } from "../src/coachAi/memory";
import {
  COACH_PERMISSION_POLICY,
  cancelForPermissionChange,
  adultCoachPermission,
  createCoachPermissionStore,
  permissionFor,
  permissionMatches,
  restoreCoachPermission,
} from "../src/coachAi/permission";
import { coachPermissionCopy } from "../src/i18n/coachPermission";
import { openAiCoachBasicAllowed } from "../src/coachAi/openAiCoachConsent";
import { CoachSendFlow } from "../src/coachAi/sendFlow";
import { requestHostedCoach } from "../src/coachAi/hostedCoachTransport";
import { hostedCoachBody } from "../src/coachAi/hostedCoachEligibility";
import { initialData } from "../src/domain/model";
import { trainingBackup } from "../src/domain/trainingBackup";
import { APP_STORAGE_KEY, createAppStoreCore } from "../src/state/appStoreCore";

function memory() {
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
  return { store, raw: () => raw };
}
test("actual Coach continuation cannot consume a new chat's question after an old permission read", async () => {
  const source = ts.createSourceFile(
    "Coach.tsx",
    readFileSync("src/screens/Coach.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let target: ts.FunctionDeclaration | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === "continueQuestion")
      target = node;
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(target);
  const script = ts.transpileModule(target.getText(source), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  for (const replaceChat of [false, true]) {
    const flow = new CoachSendFlow();
    flow.queue("old question");
    const generation = new ChatGeneration();
    const sent: string[] = [];
    let release!: () => void;
    const loaded = new Promise<void>((resolve) => {
      release = resolve;
    });
    const scope = {
      mounted: { current: true },
      remoteAllowed: { current: true },
      flow: { current: flow },
      generation: { current: generation },
      COACH_REMOTE_ENABLED: true,
      consentKey: () => "scope",
      requestConsentScope: () => "scope",
      openAiCoachBasicAllowed,
      coachPermissionStore: {
        load: () => loaded,
        getSnapshot: () => ({
          record: permissionFor("adult", "allowed"),
          ready: true,
          error: false,
          revision: 1,
        }),
        allowed: () => true,
      },
      currentAgeBand: { current: "adult" },
      hostedCoachAccess,
      coachAccountAgeAllowed,
      basicPermission: () => true,
      savedConsent: { current: null },
      savedTrainingIncluded: () => false,
      shareSaved: false,
      savedChoiceScope: { current: null },
      sendAI: async (question: string) => {
        sent.push(question);
      },
      explicitOnline: { current: false },
      permissionMatches: () => false,
      permissionQuestionEpoch: { current: 0 },
      setPermissionPopup: () => {},
      markTurn: () => {},
      setPairCode: () => {},
      setPairing: () => {},
      setShareSaved: () => {},
      setDisclosure: () => {},
      chooseOffline: () => {},
    };
    const run = new Function(
      ...Object.keys(scope),
      `${script}; return continueQuestion;`,
    )(...Object.values(scope)) as (active: object) => Promise<void>;
    const pending = run({
      hostedCoach: true,
      chatProvider: "openai",
      chatAvailable: true,
      chatPairRequired: false,
    });
    if (replaceChat) {
      generation.reset();
      flow.reset();
      flow.queue("new question");
    }
    release();
    await pending;
    assert.deepEqual(sent, replaceChat ? [] : ["old question"]);
    assert.equal(flow.question, replaceChat ? "new question" : null);
  }
});
test("first approval preserves one queued question and initial refusal does not cancel built-in completion", () => {
  const flow = new CoachSendFlow();
  flow.queue("Passing?");
  assert.equal(cancelForPermissionChange(false, true, true, "allowed", true), false);
  flow.approve("openai-policy-adult");
  assert.equal(flow.take("openai-policy-adult"), "Passing?");
  assert.equal(flow.take("openai-policy-adult"), null);
  flow.queue("First touch?");
  assert.equal(cancelForPermissionChange(false, false, true, "declined", false), false);
  assert.equal(flow.question, "First touch?");
  assert.equal(cancelForPermissionChange(true, false, true, "declined", true), true);
  assert.equal(cancelForPermissionChange(true, true, true, "allowed", true), true);
  assert.equal(cancelForPermissionChange(false, false, true, "clear", false), true);
});
test("permission is scoped, allowlisted and never converts a teen declaration into adult access", () => {
  const adult = permissionFor("adult", "allowed")!;
  assert.equal(adultCoachPermission(adult, "adult"), true);
  assert.equal(adultCoachPermission(adult, "13to17"), false);
  assert.equal(adultCoachPermission(permissionFor("13to17", "allowed"), "13to17"), false);
  assert.equal(permissionFor("13to17", "allowed")?.declarant, "declared_parent_guardian");
  assert.equal(permissionFor("under13", "allowed"), null);
  assert.equal(permissionFor(undefined, "allowed"), null);
  assert.equal(restoreCoachPermission({ ...adult, provider: "gemini" }), null);
  assert.equal(restoreCoachPermission({ ...adult, policy: "older" }), null);
  assert.deepEqual(
    restoreCoachPermission({
      ...adult,
      history: ["private"],
      savedTraining: true,
      token: "secret",
    }),
    adult,
  );
});
test("adult allow and refusal persist independently of training and do not nag automatically", async () => {
  const { store, raw } = memory();
  assert.equal(await store.save(permissionFor("adult", "allowed")!), true);
  const restored = createCoachPermissionStore({
    read: async () => raw(),
    write: async () => {},
    remove: async () => {},
  });
  await restored.load();
  assert.equal(restored.allowed("adult"), true);
  await store.save(permissionFor("adult", "declined")!);
  assert.equal(permissionMatches(store.getSnapshot().record, "adult"), true);
  assert.equal(store.getSnapshot().record?.decision, "declined");
  assert.equal(store.allowed("adult"), false);
  assert.equal(
    JSON.stringify(store.getSnapshot().record).includes("savedTrainingAllowed"),
    true,
  );
});
test("clear fences an in-flight allow write and removes its eventual persisted value", async () => {
  let release!: () => void;
  let raw: string | null = null;
  const store = createCoachPermissionStore({
    read: async () => null,
    write: (value) =>
      new Promise<void>((resolve) => {
        release = () => {
          raw = value;
          resolve();
        };
      }),
    remove: async () => {
      raw = null;
    },
  });
  const save = store.save(permissionFor("adult", "allowed")!);
  await new Promise((resolve) => setImmediate(resolve));
  const clear = store.clear();
  assert.equal(store.allowed("adult"), false);
  release();
  assert.equal(await save, false);
  assert.equal(await clear, true);
  assert.equal(raw, null);
  assert.equal(store.getSnapshot().record, null);
});
test("decline withdraws synchronously while its storage write is pending", async () => {
  let delay = false;
  let release!: () => void;
  const store = createCoachPermissionStore({
    read: async () => null,
    write: () =>
      delay
        ? new Promise<void>((resolve) => {
            release = resolve;
          })
        : Promise.resolve(),
    remove: async () => {},
  });
  await store.save(permissionFor("adult", "allowed")!);
  const revision = store.getSnapshot().revision;
  delay = true;
  const decline = store.save(permissionFor("adult", "declined")!);
  assert.equal(store.allowed("adult"), false);
  assert.notEqual(store.getSnapshot().revision, revision);
  await new Promise((resolve) => setImmediate(resolve));
  release();
  await decline;
});
test("read/write/clear failures fail closed", async () => {
  const unreadable = createCoachPermissionStore({
    read: async () => {
      throw Error();
    },
    write: async () => {},
    remove: async () => {
      throw Error();
    },
  });
  await unreadable.load();
  assert.equal(unreadable.allowed("adult"), false);
  assert.equal(await unreadable.save(permissionFor("adult", "allowed")!), false);
  assert.equal(await unreadable.clear(), false);
  assert.equal(unreadable.allowed("adult"), false);
  const unwritable = createCoachPermissionStore({
    read: async () => null,
    write: async () => {
      throw Error();
    },
    remove: async () => {},
  });
  assert.equal(await unwritable.save(permissionFor("adult", "allowed")!), false);
  assert.equal(unwritable.allowed("adult"), false);
});
test("actual backup age transitions invalidate old permission and switching back cannot revive it", async () => {
  const { store: permission } = memory();
  const adult = initialData();
  adult.onboarded = true;
  adult.profile.ageBand = "adult";
  const values = new Map([[APP_STORAGE_KEY, JSON.stringify(adult)]]);
  const app = createAppStoreCore(
    {
      getItem: async (key) => values.get(key) ?? null,
      setItem: async (key, value) => {
        values.set(key, value);
      },
      removeItem: async (key) => {
        values.delete(key);
      },
    },
    {
      onAgeTransition: (_before, after) =>
        permission.scopeAge(after.profile.ageBand, true),
    },
  );
  await app.load();
  permission.scopeAge("adult");
  await permission.save(permissionFor("adult", "allowed")!);
  const teen = { ...adult, profile: { ...adult.profile, ageBand: "13to17" as const } };
  await app.restoreTrainingBackup(trainingBackup(teen));
  assert.equal(permission.allowed("adult"), false);
  await app.restoreTrainingBackup(trainingBackup(adult));
  assert.equal(permission.allowed("adult"), false);
  const injected = { ...adult, coachPermission: permissionFor("adult", "allowed")! };
  assert.equal(trainingBackup(injected).includes("coachPermission"), false);
});
test("fresh onboarding commit preserves the just-chosen adult or teen permission and refusal", async () => {
  for (const age of ["adult", "13to17"] as const)
    for (const decision of ["allowed", "declined"] as const) {
      const { store: permission, raw } = memory();
      const data = initialData();
      const values = new Map([[APP_STORAGE_KEY, JSON.stringify(data)]]);
      const app = createAppStoreCore(
        {
          getItem: async (key) => values.get(key) ?? null,
          setItem: async (key, value) => {
            values.set(key, value);
          },
          removeItem: async (key) => {
            values.delete(key);
          },
        },
        {
          onAgeTransition: (_before, after) =>
            permission.scopeAge(after.profile.ageBand, true),
        },
      );
      await app.load();
      permission.scopeAge(undefined);
      await permission.load();
      assert.equal(await permission.save(permissionFor(age, decision)!), true);
      app.update((current) => ({
        ...current,
        onboarded: true,
        profile: { ...current.profile, ageBand: age },
      }));
      permission.scopeAge(app.getData().profile.ageBand);
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(permission.getSnapshot().record?.decision, decision);
      assert.equal(JSON.parse(raw()!).ageBand, age);
    }
});
test("revocation during auth and revoke-then-reallow cannot send or accept an old request", async () => {
  for (const allowAgain of [false, true]) {
    let allowed = true;
    let revision = 1;
    let sent = false;
    await assert.rejects(
      requestHostedCoach({
        base: "https://coach.example.com",
        body: hostedCoachBody({ message: "Passing?", context: {} }, "adult"),
        signal: new AbortController().signal,
        requestId: "12345678-1234-4123-8123-123456789012",
        expectedScope: "scope",
        currentScope: () => "scope",
        currentAgeBand: () => "adult",
        currentPermission: () => allowed,
        currentPermissionRevision: () => revision,
        identity: async () => {
          allowed = allowAgain;
          revision++;
          return { userId: "guest", idToken: "token" };
        },
        send: async () => {
          sent = true;
          return Response.json({});
        },
      }),
      (error) =>
        Boolean(
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "permission_required",
        ),
    );
    assert.equal(sent, false);
  }
});

test("expanded saved-training v2 migration rejects old Allow while preserving old refusal", async () => {
  const old = {
    version: 1,
    provider: "openai",
    policy: "openai-coach-basic-2026-11-v1",
    ageBand: "adult",
    decision: "allowed",
    declarant: "self",
  };
  assert.equal(restoreCoachPermission(old), null);
  const store = createCoachPermissionStore({
    read: async () => JSON.stringify(old),
    write: async () => {},
    remove: async () => {},
  });
  await store.load();
  assert.equal(store.allowed("adult"), false);
  assert.equal(store.getSnapshot().record, null);
  const refusal = restoreCoachPermission({
    ...old,
    decision: "declined",
    declarant: "none",
  });
  assert.equal(refusal?.decision, "declined");
  assert.equal(refusal?.version, 2);
  assert.equal(refusal?.policy, COACH_PERMISSION_POLICY);
  assert.equal(adultCoachPermission(refusal, "adult"), false);
  assert.equal(permissionFor("adult", "allowed")?.version, 2);
});

test("first-use permission separates basic messages and optional saved training", () => {
  for (const locale of ["en", "es"] as const) {
    const copy = guardianCoachCopy(locale);
    assert.ok(copy.sharing.length > 20);
    assert.ok(copy.savedDetails.length > 20);
    assert.ok(copy.declaration.length > 20);
  }
  const popup = readFileSync("src/components/CoachPermissionPopup.tsx", "utf8");
  assert.match(popup, /guardianText.sharing/);
  assert.match(popup, /guardianText.savedDetails/);
  assert.match(popup, /guardianAttested/);
  assert.match(
    readFileSync("src/screens/Settings.tsx", "utf8"),
    /<GuardianCoachSettings/,
  );
});
