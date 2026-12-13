import assert from "node:assert/strict";
import test from "node:test";
import { createLocalStoreCore } from "../src/features/localStoreCore";
import {
  avatarSeed,
  avatarStorageKey,
  bindUnboundAvatar,
  initialAvatarIdentity,
  parseAvatarSeed,
  publicationAvatarSeed,
  restoreAvatarIdentity,
  type AvatarIdentity,
} from "../src/avatar/preset";
import { publishPlayerAvatar } from "../src/avatar/publication";
import { featureResetFallbacks } from "../src/features/featureResetFallbacks";

const chosen = (owner: string | null = "owner-a"): AvatarIdentity => ({
  ...initialAvatarIdentity(),
  preset: { skin: 5, hair: 4, jersey: 2 },
  chosen: true,
  owner,
});
const options = {
  key: avatarStorageKey,
  initial: initialAvatarIdentity,
  restore: restoreAvatarIdentity,
};
function memory() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: async (key: string) => {
      values.delete(key);
    },
  };
}
test("all 216 explicit avatar choices round-trip; arbitrary IDs and URLs never become portraits", () => {
  for (let skin = 0; skin < 6; skin++)
    for (let hair = 0; hair < 6; hair++)
      for (let jersey = 0; jersey < 6; jersey++)
        assert.deepEqual(parseAvatarSeed(avatarSeed({ skin, hair, jersey })), {
          skin,
          hair,
          jersey,
        });
  for (const value of [
    undefined,
    null,
    "",
    "owner-a",
    "ba1:6:0:0",
    "ba1:0:-1:0",
    "ba1:00:1:2",
    "ba1:0:0:0\n",
    "ba2:0:0:0",
    "https://example.invalid/avatar.png",
    { skin: 1 },
  ])
    assert.equal(parseAvatarSeed(value), null);
  assert.throws(() => avatarSeed({ skin: 1, hair: 1.5, jersey: 0 }));
});
test("saved choice, appearance mode and account binding survive a fresh store", async () => {
  const storage = memory();
  const first = createLocalStoreCore(options, storage);
  assert.equal(await first.update(() => chosen()), true);
  const reopened = createLocalStoreCore(options, storage);
  await reopened.load();
  assert.deepEqual(reopened.get(), chosen());
  assert.equal(
    publicationAvatarSeed((await reopened.readPersisted())!, "owner-a"),
    "ba1:5:4:2",
  );
});
test("default and legacy unbound choices never auto-publish on sign-in; explicit directory submission can bind", () => {
  assert.equal(publicationAvatarSeed(initialAvatarIdentity(), "owner-a"), undefined);
  const unbound = chosen(null);
  assert.equal(publicationAvatarSeed(unbound, "owner-a"), undefined);
  const bound = bindUnboundAvatar(unbound, "owner-a");
  assert.equal(publicationAvatarSeed(bound, "owner-a"), "ba1:5:4:2");
  assert.equal(bindUnboundAvatar(bound, "owner-b"), bound);
  const { owner: _owner, ...legacy } = chosen();
  assert.equal(
    publicationAvatarSeed(restoreAvatarIdentity(legacy), "owner-b"),
    undefined,
  );
});
test("A to B to A never inherits the other account's public avatar", () => {
  const identity = chosen("owner-a");
  assert.equal(publicationAvatarSeed(identity, "owner-a"), "ba1:5:4:2");
  assert.equal(publicationAvatarSeed(identity, "owner-b"), undefined);
  assert.equal(
    publicationAvatarSeed(bindUnboundAvatar(identity, "owner-b"), "owner-b"),
    undefined,
  );
  assert.equal(publicationAvatarSeed(identity, "owner-a"), "ba1:5:4:2");
});
test("photo mode preserves the preset and publishes only a clear, never a photo URI", () => {
  const identity = { ...chosen(), mode: "photo" as const };
  assert.equal(publicationAvatarSeed(identity, "owner-a"), null);
  assert.deepEqual(
    restoreAvatarIdentity(JSON.parse(JSON.stringify(identity))).preset,
    chosen().preset,
  );
});
test("a failed disk write is not eligible for sharing; retry commits the explicit choice", async () => {
  const storage = memory();
  let fail = true;
  const store = createLocalStoreCore(options, {
    ...storage,
    setItem: async (key, value) => {
      if (fail) throw Error("disk");
      await storage.setItem(key, value);
    },
  });
  assert.equal(await store.update(() => chosen()), false);
  assert.equal(await store.readPersisted(), null);
  fail = false;
  assert.equal(await store.retry(), true);
  assert.deepEqual(await store.readPersisted(), chosen());
});
test("reset fences pending avatar writes and resets even if the screen never loaded", async () => {
  const storage = memory();
  const store = createLocalStoreCore(options, storage);
  await store.update(() => chosen());
  await store.reset();
  assert.equal(storage.values.has(avatarStorageKey), false);
  assert.equal((await store.readPersisted())?.chosen, false);
  storage.values.set(avatarStorageKey, JSON.stringify(chosen()));
  await featureResetFallbacks(storage, async () => {}).get(avatarStorageKey)!();
  assert.equal(storage.values.has(avatarStorageKey), false);
});
test("avatar RPC sends only the constrained preset and rejects stale account, reset and wrong-account choices", async () => {
  const calls: { action: string; body: unknown; scope: number }[] = [];
  let revision = 1;
  let current = true;
  const connection = {
    getRevision: () => revision,
    assertAccess: (scope: number) => {
      if (scope !== revision) throw Error("account changed");
    },
    call: async <T>(action: string, body: unknown, scope: number) => {
      calls.push({ action, body, scope });
      return { avatarSeed: "ba1:5:4:2" } as T;
    },
  };
  const assertCurrent = () => {
    if (!current) throw Error("reset");
  };
  await publishPlayerAvatar(connection, chosen(), "owner-a", 1, assertCurrent);
  assert.deepEqual(calls, [
    { action: "setPlayerAvatar", body: { avatarSeed: "ba1:5:4:2" }, scope: 1 },
  ]);
  await assert.rejects(
    publishPlayerAvatar(connection, chosen(), "owner-b", 1, assertCurrent),
  );
  revision = 2;
  await assert.rejects(
    publishPlayerAvatar(connection, chosen(), "owner-a", 1, assertCurrent),
  );
  current = false;
  await assert.rejects(
    publishPlayerAvatar(connection, chosen(), "owner-a", 2, assertCurrent),
  );
  assert.equal(calls.length, 1);
});
test("account changes while an avatar response is pending cannot report success", async () => {
  let revision = 1,
    release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const connection = {
    getRevision: () => revision,
    assertAccess: (scope: number) => {
      if (scope !== revision) throw Error("account changed");
    },
    call: async <T>() => {
      await pending;
      return { avatarSeed: "ba1:5:4:2" } as T;
    },
  };
  const result = publishPlayerAvatar(connection, chosen(), "owner-a", 1, () => {});
  revision = 2;
  release();
  await assert.rejects(result, /account changed/);
});
