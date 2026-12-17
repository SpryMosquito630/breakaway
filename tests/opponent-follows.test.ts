import assert from "node:assert/strict";
import test from "node:test";
import { createLocalStoreCore } from "../src/features/localStoreCore";
import { featureResetFallbacks } from "../src/features/featureResetFallbacks";
import * as follows from "../src/social/opponentFollows";
import { leagueOpponentProfile } from "../src/social/leagueOpponentProfile";
import { leagueOpponentProgress } from "../src/social/leagueOpponentProgress";
import { nativeHookHarness } from "./helpers/nativeHookHarness";
import { createLeaguePreview } from "./helpers/leagueFixture";
import { socialCopy } from "../src/i18n/social";

function fixture() {
  const { league } = createLeaguePreview();
  league.cohortId = "12345678-1234-1234-1234-123456789abc";
  const standing = league.items[0];
  standing.player = {
    ...standing.player,
    kind: "computer",
    id: `league-computer:${league.cohortId}:1`,
    name: "Alex Rivera",
    handle: "",
  };
  const profile = { standing, tier: league.tier, end: league.end };
  assert.ok(follows.validFollowedOpponent(profile));
  return { league, profile };
}
const options = {
  key: follows.opponentFollowsKey,
  initial: follows.initialOpponentFollows,
  restore: follows.restoreOpponentFollows,
};
function memory() {
  let raw: string | null = null;
  return {
    getItem: async () => raw,
    setItem: async (_key: string, value: string) => {
      raw = value;
    },
    removeItem: async () => {
      raw = null;
    },
  };
}

test("opponent follows survive reload, deduplicate per owner, unfollow independently and reset", async () => {
  const storage = memory();
  const store = createLocalStoreCore(options, storage);
  const { profile } = fixture();
  for (const owner of ["one", "one", "two"])
    assert.equal(
      await store.update((data) =>
        follows.changeOpponentFollow(data, owner, profile, true),
      ),
      true,
    );
  const reloaded = createLocalStoreCore(options, storage);
  await reloaded.load();
  assert.equal(reloaded.get().accounts.one.length, 1);
  assert.equal(reloaded.get().accounts.two.length, 1);
  await reloaded.update((data) =>
    follows.changeOpponentFollow(data, "one", profile, false),
  );
  assert.equal(reloaded.get().accounts.one.length, 0);
  assert.equal(reloaded.get().accounts.two.length, 1);
  const player = follows.opponentConnection(profile);
  assert.equal(player.isFollowing, true);
  assert.equal(player.followingCount, null);
  assert.equal(player.followerCount, null);
  assert.equal(player.kind, "computer");
  await featureResetFallbacks(storage, async () => {}).get(follows.opponentFollowsKey)!();
  assert.equal(await storage.getItem(), null);
});

test("corrupt local relationships fail closed and cannot impersonate real accounts", () => {
  const { profile } = fixture();
  for (const bad of [
    {},
    { version: 2, accounts: {} },
    { version: 1, accounts: { one: [{ ...profile, tier: 999 }] } },
    {
      version: 1,
      accounts: { one: [{ ...profile, standing: { ...profile.standing, xp: -1 } }] },
    },
    {
      version: 1,
      accounts: {
        one: [
          {
            ...profile,
            standing: {
              ...profile.standing,
              player: { ...profile.standing.player, kind: "real" },
            },
          },
        ],
      },
    },
  ])
    assert.throws(() => follows.restoreOpponentFollows(bad));
});

test("saved profiles retain stable identity and last observed progress across rollover, with viewer/privacy isolation", () => {
  const { profile, league } = fixture();
  const data = follows.changeOpponentFollow(
    follows.initialOpponentFollows(),
    "one",
    profile,
    true,
  );
  const nextLeague = structuredClone(league);
  nextLeague.items[0].xp += 30;
  const refreshed = follows.refreshOpponentFollows(data, "one", nextLeague);
  assert.equal(refreshed.accounts.one[0].standing.xp, profile.standing.xp + 30);
  assert.equal(data.accounts.one[0].standing.xp, profile.standing.xp);
  const social = {
    connection: {
      configured: true,
      eligible: true,
      loading: false,
      error: "",
      user: { id: "one", email: "", verified: true },
    },
    own: { listed: true },
    league: null,
    error: false,
    syncError: false,
    opponentFollows: { items: refreshed.accounts.one, ready: true },
  };
  const route = {
    id: profile.standing.player.id,
    viewerId: "one",
    cohortId: league.cohortId,
  };
  assert.equal(
    leagueOpponentProfile(social, route, Date.parse(profile.end) + 1)?.standing.xp,
    profile.standing.xp + 30,
  );
  assert.equal(leagueOpponentProfile(social, { ...route, viewerId: "two" }), null);
  assert.equal(leagueOpponentProfile({ ...social, own: { listed: false } }, route), null);
  assert.equal(
    leagueOpponentProfile(
      { ...social, opponentFollows: { items: [], ready: true } },
      route,
    ),
    null,
  );
});

test("only deterministic practice trophies unlock at completed simulated drill thresholds", () => {
  const { profile } = fixture();
  const progress = (xp: number) =>
    leagueOpponentProgress({ ...profile, standing: { ...profile.standing, xp } })!;
  assert.deepEqual(progress(0).earnedAchievements, []);
  assert.deepEqual(progress(19).earnedAchievements, []);
  assert.deepEqual(progress(20).earnedAchievements, [
    { trackId: "showing-up", level: 1 },
    { trackId: "drill-finisher", level: 1 },
    { trackId: "time-on-ball", level: 1 },
    { trackId: "explorer", level: 1 },
  ]);
  assert.deepEqual(
    progress(199).earnedAchievements?.find((x) => x.trackId === "drill-finisher"),
    { trackId: "drill-finisher", level: 1 },
  );
  assert.deepEqual(
    progress(200).earnedAchievements?.find((x) => x.trackId === "drill-finisher"),
    { trackId: "drill-finisher", level: 2 },
  );
  assert.deepEqual(progress(980).earnedAchievements, progress(980).earnedAchievements);
  assert.ok(
    progress(980).earnedAchievements!.every((x) =>
      ["showing-up", "drill-finisher", "time-on-ball", "explorer"].includes(x.trackId),
    ),
  );
});

function hook(storage = memory()) {
  const store = createLocalStoreCore(options, storage);
  let owner = "one",
    revision = 1;
  const connection = {
    getRevision: () => revision,
    getSnapshot: () => ({ user: { id: owner } }),
    assertAccess: (scope: number) => {
      if (scope !== revision) throw Error("Stale account");
    },
  };
  const harness = nativeHookHarness(
    "src/social/useOpponentFollows.ts",
    "useOpponentFollows",
    {
      "../features/localStore": {
        createLocalStore: () => ({
          ...store,
          useStore: () => ({ ...store.getSnapshot(), retry: store.retry }),
        }),
      },
      "./network": { socialConnection: connection },
      "./opponentFollows": follows,
    },
  );
  return {
    store,
    draw: (allowed = true) => harness.render({ owner, allowed, league: null }) as any,
    switchOwner: (next: string) => {
      owner = next;
      revision++;
    },
  };
}

test("a delayed follow cannot populate another account after hydration or queued work", async () => {
  const storage = memory();
  let release!: (value: null) => void;
  storage.getItem = () =>
    new Promise((resolve) => {
      release = resolve;
    });
  const h = hook(storage);
  const original = h.draw();
  const pending = original.setFollowing(fixture().profile, true);
  h.switchOwner("two");
  assert.equal(h.draw().items.length, 0);
  release(null);
  await assert.rejects(pending);
  assert.deepEqual(h.store.get().accounts, {});
});

test("a write that finishes after switching accounts stays with its original owner; disk failures expose retry", async () => {
  const storage = memory();
  let release!: () => void;
  storage.setItem = async () =>
    new Promise<void>((resolve) => {
      release = resolve;
    });
  const h = hook(storage);
  await h.store.load();
  const pending = h.draw().setFollowing(fixture().profile, true);
  await new Promise((resolve) => setImmediate(resolve));
  h.switchOwner("two");
  assert.equal(h.draw().items.length, 0);
  release();
  await assert.rejects(pending);
  assert.equal(h.store.get().accounts.one.length, 1);
  assert.equal(h.store.get().accounts.two, undefined);
  const brokenStorage = memory();
  brokenStorage.setItem = async () => {
    throw Error("disk full");
  };
  const broken = hook(brokenStorage);
  await broken.store.load();
  await assert.rejects(broken.draw().setFollowing(fixture().profile, true));
  assert.ok(broken.draw().error);
  brokenStorage.setItem = async () => {};
  assert.equal(await broken.draw().retry(), true);
  assert.equal(broken.draw().error, null);
});

test("the owner's Following list routes saved opponents to their profile and never adds them to followers or other owners", async () => {
  const { profile, league } = fixture();
  const realPlayer = {
    ...league.items[1].player,
    kind: "real",
    id: "real-player",
    isFollowing: false,
  };
  let kind = "following",
    playerId = "one";
  const destinations: unknown[] = [];
  const requests: unknown[] = [];
  const changes: unknown[] = [];
  let finish: ((player: typeof realPlayer) => void) | undefined;
  let fail = false;
  const social = {
    connection: { configured: true, eligible: true, user: { verified: true, id: "one" } },
    opponentFollows: {
      items: [profile],
      ready: true,
      error: null,
      setFollowing: async (saved: typeof profile, desired: boolean) => {
        changes.push([saved.standing.player.id, desired]);
        social.opponentFollows.items = [];
      },
    },
    refresh: () => {},
    network: {
      getFollowing: async (id: string) => {
        requests.push(["following", id]);
        return { items: [realPlayer], nextCursor: null };
      },
      getFollowers: async (id: string) => {
        requests.push(["followers", id]);
        return { items: [realPlayer], nextCursor: null };
      },
      setFollowing: async (id: string, desired: boolean) => {
        changes.push([id, desired]);
        if (fail) throw Error("offline");
        return new Promise<typeof realPlayer>((resolve) => {
          finish = resolve;
        });
      },
    },
  };
  const h = nativeHookHarness("src/screens/PlayerConnections.tsx", "PlayerConnections", {
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native": {
      ActivityIndicator: "ActivityIndicator",
      Pressable: "Pressable",
      Text: "Text",
      View: "View",
    },
    "lucide-react-native": { ChevronRight: "ChevronRight" },
    "../components/ui": { Button: "Button", Page: "Page" },
    "../components/SocialAvatar": { SocialAvatar: "SocialAvatar" },
    "../components/ProfileFollowButton": { ProfileFollowButton: "ProfileFollowButton" },
    "../social/lifetimeStores": {
      achievementActionToken: () => 1,
      recordAchievementAction: async () => true,
    },
    "../theme/ThemeProvider": { useTheme: () => ({ C: {}, s: {} }) },
    "../i18n/LocaleProvider": { useLocale: () => ({ locale: "en" }) },
    "../i18n/social": { socialCopy },
    "../social/SocialProvider": { useSocial: () => social },
    "../social/opponentFollows": follows,
    "../social/leagueOpponentProfile": { leagueOpponentProfile },
  });
  const draw = () =>
    h.render({
      route: { params: { kind, playerId } },
      navigation: { push: (...args: unknown[]) => destinations.push(args) },
    });
  draw();
  await h.flush();
  const row = h
    .nodes()
    .find(
      (node) =>
        node.type === "Pressable" &&
        node.props.accessibilityLabel === profile.standing.player.name,
    )!;
  assert.ok(row);
  row.props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(destinations)), [
    [
      "LeagueOpponentProfile",
      {
        id: profile.standing.player.id,
        cohortId: profile.standing.player.id.split(":")[1],
        viewerId: "one",
      },
    ],
  ]);
  const savedControl = h
    .nodes()
    .find(
      (node) =>
        node.type === "ProfileFollowButton" &&
        node.props.accessibilityLabel === `Unfollow ${profile.standing.player.name}`,
    )!;
  assert.equal(savedControl.props.compact, true);
  savedControl.props.onPress();
  await h.flush();
  assert.deepEqual(changes, [[profile.standing.player.id, false]]);
  for (const next of ["followers", "following"]) {
    kind = next;
    playerId = next === "following" ? "two" : "one";
    draw();
    await h.flush();
    assert.equal(
      h
        .nodes()
        .some((node) => node.props.accessibilityLabel === profile.standing.player.name),
      false,
    );
    const realRow = h
      .nodes()
      .find((node) => node.props.accessibilityLabel === realPlayer.name)!;
    assert.ok(realRow);
    realRow.props.onPress();
    assert.deepEqual(JSON.parse(JSON.stringify(destinations.at(-1))), [
      "PublicPlayerProfile",
      { id: realPlayer.id },
    ]);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(requests)), [
    ["following", "one"],
    ["followers", "one"],
    ["following", "two"],
  ]);
  const control = () =>
    h
      .nodes()
      .find(
        (node) =>
          node.type === "ProfileFollowButton" &&
          node.props.accessibilityLabel.endsWith(realPlayer.name),
      )!;
  control().props.onPress();
  control().props.onPress();
  draw();
  assert.equal(control().props.busy, true);
  assert.deepEqual(changes.at(-1), [realPlayer.id, true]);
  assert.equal(changes.length, 2);
  finish!({ ...realPlayer, isFollowing: true });
  await h.flush();
  assert.equal(control().props.following, true);
  assert.equal(control().props.busy, false);
  fail = true;
  control().props.onPress();
  await h.flush();
  assert.equal(control().props.following, true);
  assert.ok(
    h.nodes().some((node) => node.props.children === socialCopy("saveError", "en")),
  );
  fail = false;
  control().props.onPress();
  social.connection.user.id = "other-viewer";
  draw();
  finish!({ ...realPlayer, isFollowing: true });
  await h.flush();
  assert.equal(control().props.following, false);
  assert.equal(control().props.busy, false);
});

test("opponent Followers shows only the verified viewer's actual profile, navigates to Progress, and never calls real follower APIs", async () => {
  const { profile, league } = fixture();
  const own = {
    ...league.items[1].player,
    kind: "real" as const,
    id: "one",
    name: "My player",
    handle: "my_player",
    listed: true,
    avatarSeed: "ba1:1:3:5",
  };
  const social = {
    connection: {
      configured: true,
      eligible: true,
      loading: false,
      error: "",
      user: { verified: true, id: "one", email: "" },
    },
    own,
    league,
    error: false,
    syncError: false,
    opponentFollows: {
      items: [profile] as (typeof profile)[],
      ready: true,
      error: null as string | null,
      retry: async () => true,
    },
    network: new Proxy(
      {},
      { get: () => assert.fail("Opponent followers must not use real-player APIs") },
    ),
  };
  const destinations: unknown[] = [];
  const tabChanges: unknown[] = [];
  const h = nativeHookHarness("src/screens/PlayerConnections.tsx", "PlayerConnections", {
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native": {
      ActivityIndicator: "ActivityIndicator",
      Pressable: "Pressable",
      Text: "Text",
      View: "View",
    },
    "lucide-react-native": { ChevronRight: "ChevronRight" },
    "../components/ui": { Button: "Button", Page: "Page" },
    "../components/SocialAvatar": { SocialAvatar: "SocialAvatar" },
    "../components/ProfileFollowButton": { ProfileFollowButton: "ProfileFollowButton" },
    "../social/lifetimeStores": {
      achievementActionToken: () => 1,
      recordAchievementAction: async () => true,
    },
    "../theme/ThemeProvider": { useTheme: () => ({ C: {}, s: {} }) },
    "../i18n/LocaleProvider": { useLocale: () => ({ locale: "en" }) },
    "../i18n/social": { socialCopy },
    "../social/SocialProvider": { useSocial: () => social },
    "../social/opponentFollows": follows,
    "../social/leagueOpponentProfile": { leagueOpponentProfile },
  });
  const params = {
    playerId: profile.standing.player.id,
    cohortId: league.cohortId,
    viewerId: "one",
    kind: "followers",
  };
  const draw = (changes = {}) =>
    h.render({
      route: { params: { ...params, ...changes } },
      navigation: {
        navigate: (...args: unknown[]) => destinations.push(args),
        setParams: (changes: unknown) => tabChanges.push(changes),
      },
    });
  const myRow = () =>
    h
      .nodes()
      .find(
        (node) => node.type === "Pressable" && node.props.accessibilityLabel === own.name,
      );
  draw();
  await h.flush();
  const tabs = h.nodes().filter((node) => node.props.accessibilityRole === "tab");
  assert.deepEqual(
    Array.from(tabs, (node) => node.props.children.props.children),
    ["Following", "Followers"],
  );
  assert.ok(tabs.every((node) => !node.props.disabled));
  tabs[0].props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(tabChanges)), [{ kind: "following" }]);
  draw({ kind: "following" });
  assert.equal(myRow(), undefined);
  assert.ok(h.nodes().some((node) => node.props.children === "No following to show"));
  assert.ok(
    h
      .nodes()
      .some(
        (node) => node.props.children === "This player's following list isn't available.",
      ),
  );
  draw();
  assert.ok(myRow());
  const avatar = h.nodes().find((node) => node.type === "SocialAvatar")!;
  assert.equal(avatar.props.name, own.name);
  assert.equal(avatar.props.avatarSeed, own.avatarSeed);
  myRow()!.props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(destinations)), [
    ["Main", { screen: "Progress" }],
  ]);
  assert.ok(
    h.nodes().some((node) => node.props.children === "Only your follow is shown."),
  );
  social.opponentFollows.items = [];
  draw();
  assert.equal(myRow(), undefined);
  assert.ok(h.nodes().some((node) => node.props.children === "No followers to show"));
  social.opponentFollows.items = [profile];
  for (const change of [
    { viewerId: "other" },
    { cohortId: "other" },
    { kind: "following" },
  ]) {
    draw(change);
    assert.equal(myRow(), undefined);
  }
  social.opponentFollows.error = "disk unavailable";
  draw();
  assert.equal(myRow(), undefined);
  assert.ok(
    h.nodes().some((node) => node.type === "Button" && node.props.label === "Try again"),
  );
  social.opponentFollows.error = null;
  social.connection.user.id = "two";
  draw();
  assert.equal(myRow(), undefined);
  social.connection.user.id = "one";
  social.own.listed = false;
  draw();
  assert.equal(myRow(), undefined);
});
