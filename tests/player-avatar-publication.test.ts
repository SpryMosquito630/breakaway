import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  initialAvatarIdentity,
  parseAvatarSeed,
  publicationAvatarSeed,
  type AvatarIdentity,
} from "../src/avatar/preset";
import { publishPlayerAvatar } from "../src/avatar/publication";

/** Run the production hook with synthetic storage/account edges; never import the live network. */
function publication() {
  const source = ts.createSourceFile(
    "avatar.ts",
    readFileSync("src/avatar/useAvatarPublication.ts", "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const declaration = source.statements.find(
    (node) =>
      ts.isFunctionDeclaration(node) && node.name?.text === "useAvatarPublication",
  )!;
  const script = ts.transpileModule(declaration.getText(source).replace("export ", ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let id = "owner-a",
    revision = 1,
    epoch = 0,
    dirty = true,
    cursor = 0;
  let readGate: Promise<void> = Promise.resolve();
  let rpcGate: Promise<void> = Promise.resolve();
  let rpcFails = false;
  let ownSeed = "owner-a";
  let allowed = true;
  let snapshot = {
    ready: true,
    resetting: false,
    error: null as string | null,
    data: {
      ...initialAvatarIdentity(),
      owner: "owner-a",
      chosen: true,
    } as AvatarIdentity,
  };
  const hooks: any[] = [],
    effects: (() => void)[] = [];
  const calls: { action: string; body: any; scope: number; owner: string }[] = [];
  let published = 0,
    failed = false;
  const onPublished = () => {
    published++;
  };
  const scope = {
    parseAvatarSeed,
    publicationAvatarSeed,
    publishPlayerAvatar,
    playerAvatarStore: {
      useStore: () => snapshot,
      getGeneration: () => epoch,
      getSnapshot: () => snapshot,
      readPersisted: async () => {
        await readGate;
        return snapshot.error ? null : snapshot.data;
      },
    },
    socialConnection: {
      getRevision: () => revision,
      assertAccess: (value: number) => {
        if (value !== revision) throw Error("account changed");
      },
      call: async (action: string, body: any, scope: number) => {
        calls.push({ action, body, scope, owner: id });
        await rpcGate;
        if (rpcFails) throw Error("RPC unavailable");
        return { avatarSeed: body.avatarSeed ?? id };
      },
    },
    useRef: (value: unknown) => {
      const index = cursor++;
      return hooks[index] ?? (hooks[index] = { current: value });
    },
    useState: (value: unknown) => {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = value;
      return [
        hooks[index],
        (change: any) => {
          const next = typeof change === "function" ? change(hooks[index]) : change;
          if (next !== hooks[index]) {
            hooks[index] = next;
            dirty = true;
          }
        },
      ];
    },
    useEffect: (effect: () => (() => void) | void, deps: unknown[]) => {
      const index = cursor++,
        previous = hooks[index];
      if (previous && deps.every((value, i) => Object.is(value, previous.deps[i])))
        return;
      hooks[index] = { deps };
      effects.push(() => {
        previous?.cleanup?.();
        hooks[index].cleanup = effect();
      });
    },
  };
  const hook = new Function(
    ...Object.keys(scope),
    `${script};return useAvatarPublication;`,
  )(...Object.values(scope));
  return {
    calls,
    get published() {
      return published;
    },
    get failed() {
      return failed;
    },
    switchOwner(owner: string) {
      id = owner;
      revision++;
      ownSeed = owner;
      dirty = true;
    },
    setOwnSeed(value: string) {
      ownSeed = value;
      dirty = true;
    },
    setAllowed(value: boolean) {
      allowed = value;
      dirty = true;
    },
    setError(value: string | null) {
      snapshot = { ...snapshot, error: value };
      dirty = true;
    },
    setRpcFails(value: boolean) {
      rpcFails = value;
    },
    setReadGate(value: Promise<void>) {
      readGate = value;
    },
    setRpcGate(value: Promise<void>) {
      rpcGate = value;
    },
    reset() {
      epoch++;
      snapshot = { ...snapshot, data: initialAvatarIdentity() };
      dirty = true;
    },
    async settle() {
      for (let turn = 0; turn < 18; turn++) {
        if (dirty) {
          dirty = false;
          cursor = 0;
          effects.length = 0;
          failed = hook({
            id,
            own: { id, listed: true, avatarSeed: ownSeed },
            allowed,
            onPublished,
            retry: 0,
          });
          for (const effect of effects) effect();
        }
        await Promise.resolve();
      }
    },
  };
}
test("actual avatar hook publishes only its bound owner across A to B to A", async () => {
  const app = publication();
  await app.settle();
  assert.equal(app.calls.length, 1);
  app.switchOwner("owner-b");
  await app.settle();
  assert.equal(app.calls.length, 1);
  app.switchOwner("owner-a");
  await app.settle();
  assert.equal(app.calls.length, 2);
  assert.deepEqual(
    app.calls.map((call) => call.owner),
    ["owner-a", "owner-a"],
  );
});
test("actual hook fences a pending durable read on account switch or reset", async () => {
  for (const change of ["account", "reset"]) {
    const app = publication();
    let release!: () => void;
    app.setReadGate(
      new Promise<void>((resolve) => {
        release = resolve;
      }),
    );
    await app.settle();
    if (change === "account") app.switchOwner("owner-b");
    else app.reset();
    await app.settle();
    release();
    await app.settle();
    assert.equal(app.calls.length, 0);
    assert.equal(app.published, 0);
  }
});
test("actual hook never publishes unsaved data or without directory eligibility", async () => {
  const failed = publication();
  failed.setError("disk write failed");
  await failed.settle();
  assert.equal(failed.calls.length, 0);
  const denied = publication();
  denied.setAllowed(false);
  await denied.settle();
  assert.equal(denied.calls.length, 0);
});
test("an acknowledged canonical avatar clears a failed-response retry state", async () => {
  const app = publication();
  app.setRpcFails(true);
  await app.settle();
  assert.equal(app.failed, true);
  app.setOwnSeed("ba1:2:2:0");
  await app.settle();
  assert.equal(app.failed, false);
  assert.equal(app.calls.length, 1);
});
