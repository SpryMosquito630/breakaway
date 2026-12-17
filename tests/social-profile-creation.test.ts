import assert from "node:assert/strict";
import test from "node:test";
import {
  playerDisplayName,
  playerProfileName,
  saveNamedPlayerProfile,
} from "../src/social/profileCreation";
import type { PublicPlayer, PublicProfileInput } from "../src/social/networkTypes";

const userId = "11111111-1111-4111-8111-111111111111";
const player = (input: PublicProfileInput) =>
  ({ kind: "real", id: userId, ...input }) as PublicPlayer;

test("own card prefers onboarding name and uses an existing profile name before generic copy", () => {
  assert.equal(playerDisplayName(" Alex ", "Old nickname"), "Alex");
  assert.equal(playerDisplayName(" ", " Existing name "), "Existing name");
  assert.equal(playerDisplayName(undefined, "Existing name"), "Existing name");
  assert.equal(playerDisplayName(undefined, undefined), "");
  assert.equal(playerDisplayName("Your game", "Alex"), "Your game");
  assert.equal(playerDisplayName("A".repeat(40)), "A".repeat(40));
});

test("profile identity reuses onboarding name and only falls back for legacy saves", () => {
  assert.equal(playerProfileName("  Alex  ", "Old nickname"), "Alex");
  assert.equal(playerProfileName(undefined, "Existing name"), "Existing name");
  assert.equal(playerProfileName(" ", " "), "");
  assert.equal(Array.from(playerProfileName("⚽".repeat(40))).length, 32);
});

test("onboarding names create valid stable handles without another user entry", async () => {
  for (const name of ["Alex", "Éloïse O’Neill", "小明", "A", "a".repeat(32)]) {
    const calls: PublicProfileInput[] = [];
    const save = async (input: PublicProfileInput) => {
      calls.push(input);
      return player(input);
    };
    await saveNamedPlayerProfile(save, { name, userId });
    await saveNamedPlayerProfile(save, { name, userId });
    assert.equal(calls[0].name, name);
    assert.equal(calls[0].listed, true);
    assert.match(calls[0].handle, /^[a-z0-9_]{3,24}$/);
    assert.equal(calls[0].handle, calls[1].handle);
  }
});

test("players with the same name receive separate automatic handles", async () => {
  const first = await saveNamedPlayerProfile(async (p) => player(p), {
    name: "Alex",
    userId,
  });
  const second = await saveNamedPlayerProfile(async (p) => player(p), {
    name: "Alex",
    userId: "22222222-2222-4222-8222-222222222222",
  });
  assert.notEqual(first?.handle, second?.handle);
});

test("server uniqueness conflicts retry without asking the player for a username", async () => {
  const handles: string[] = [];
  const result = await saveNamedPlayerProfile(
    async (input) => {
      handles.push(input.handle);
      if (handles.length < 3)
        throw Error(
          'duplicate key value violates unique constraint "profiles_handle_key"',
        );
      return player(input);
    },
    { name: "A long player name", userId },
  );
  assert.equal(handles.length, 3);
  assert.equal(new Set(handles).size, 3);
  handles.forEach((handle) => assert.match(handle, /^[a-z0-9_]{3,24}$/));
  assert.equal(result?.name, "A long player name");
});

test("editing or restoring a hidden profile preserves its existing handle", async () => {
  const result = await saveNamedPlayerProfile(async (p) => player(p), {
    name: "Alex",
    userId,
    existingHandle: "original_handle",
  });
  assert.equal(result?.handle, "original_handle");
  assert.equal(result?.listed, true);
});

test("automatic creation does not retry permission/network errors or an obsolete owner", async () => {
  let calls = 0;
  await assert.rejects(
    saveNamedPlayerProfile(
      async () => {
        calls++;
        throw Error("Verify your player account.");
      },
      { name: "Alex", userId },
    ),
    /Verify your player account/,
  );
  assert.equal(calls, 1);
  let current = true;
  calls = 0;
  await saveNamedPlayerProfile(
    async () => {
      calls++;
      current = false;
      throw Error("handle already exists");
    },
    { name: "Alex", userId },
    () => current,
  );
  assert.equal(calls, 1);
});

test("collision retries are bounded and end with a profile-level error", async () => {
  let calls = 0;
  await assert.rejects(
    saveNamedPlayerProfile(
      async () => {
        calls++;
        throw Error("handle already exists");
      },
      { name: "Alex", userId },
    ),
    /Couldn't create your player profile/,
  );
  assert.equal(calls, 5);
});
