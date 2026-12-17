import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { createLeaguePreview } from "./helpers/leagueFixture";
import { leagueOpponentProfile } from "../src/social/leagueOpponentProfile";
import { leagueZoneMarkers } from "../src/social/leaguePresentation";
import { leagueTierForId } from "../src/social/practiceLeague";
import { leagueOpponentProgress } from "../src/social/leagueOpponentProgress";
import { leaguePlayerAvatarSeed } from "../src/social/leagueOpponentAvatar";
import { parseAvatarSeed } from "../src/avatar/preset";
import { leagueTitle, socialCopy } from "../src/i18n/social";
import { validFollowedOpponent } from "../src/social/opponentFollows";

function fixture() {
  const { league, selfId } = createLeaguePreview();
  league.cohortId = "12345678-1234-1234-1234-123456789abc";
  const row = league.items[0];
  row.player = {
    ...row.player,
    kind: "computer",
    id: `league-computer:${league.cohortId}:1`,
    handle: "",
    position: undefined,
  };
  const social = {
    connection: {
      configured: true,
      eligible: true,
      loading: false,
      error: "",
      user: { id: selfId, verified: true, email: "" },
    },
    own: { listed: true },
    league,
    error: false,
    syncError: false,
  };
  const params = { id: row.player.id, cohortId: league.cohortId, viewerId: selfId };
  return { social, params, row, selfId };
}

function declaration(file: string, name: string) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const node = source.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
  );
  assert.ok(node);
  return node.getText(source).replace(/^export /, "");
}
function compile(code: string, name: string, scope: Record<string, unknown>) {
  const script = ts.transpileModule(code, {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${script}; return ${name};`)(
    ...Object.values(scope),
  );
}
type Element = { type: string; props: Record<string, any>; children: any[] };
function find(root: any, predicate: (element: Element) => boolean): Element[] {
  if (Array.isArray(root)) return root.flatMap((child) => find(child, predicate));
  if (!root || typeof root !== "object" || !root.type) return [];
  return [...(predicate(root) ? [root] : []), ...find(root.children, predicate)];
}
const React = {
  createElement: (type: string, props: object, ...children: unknown[]) => ({
    type,
    props: props ?? {},
    children,
  }),
};

test("fictional ratings and portraits are stable, bounded, and restricted to valid computer identities", () => {
  const { social, params, row } = fixture();
  const profile = leagueOpponentProfile(social, params)!;
  const initial = leagueOpponentProgress(profile)!;
  assert.equal(initial.playerCard!.skills.length, 6);
  assert.equal(
    initial.playerCard!.overall,
    Math.round(
      initial.playerCard!.skills.reduce((sum, skill) => sum + skill.rating, 0) / 6,
    ),
  );
  assert.ok(
    initial.playerCard!.skills.every(
      (skill) =>
        Number.isInteger(skill.rating) &&
        skill.rating >= 20 &&
        skill.rating <= 85 &&
        skill.starting,
    ),
  );
  assert.equal(initial.playerCard!.tested, 0);
  assert.equal(initial.currentStreak, 0);
  assert.equal(initial.topThreeFinishes, 0);
  assert.deepEqual(initial.earnedAchievements, [
    { trackId: "showing-up", level: 1 },
    { trackId: "drill-finisher", level: 2 },
    { trackId: "time-on-ball", level: 3 },
    { trackId: "explorer", level: 1 },
  ]);
  row.xp += 37;
  const refreshed = leagueOpponentProgress(profile)!;
  assert.deepEqual(refreshed.playerCard, initial.playerCard);
  assert.equal(refreshed.totalXp, row.xp);
  assert.notDeepEqual(
    leagueOpponentProgress({ ...profile, tier: 10 })?.playerCard,
    initial.playerCard,
  );
  assert.notDeepEqual(
    leagueOpponentProgress({
      ...profile,
      standing: {
        ...row,
        player: { ...row.player, id: `league-computer:${social.league.cohortId}:2` },
      },
    })?.playerCard,
    initial.playerCard,
  );
  const avatars = Array.from({ length: 14 }, (_, index) =>
    leaguePlayerAvatarSeed({
      ...row.player,
      id: `league-computer:${social.league.cohortId}:${index + 1}`,
    }),
  );
  assert.equal(new Set(avatars).size, 14);
  assert.ok(avatars.every((seed) => parseAvatarSeed(seed)));
  for (const player of [
    { ...row.player, kind: "real" as const },
    { ...row.player, id: `league-computer:${social.league.cohortId}:15` },
    { ...row.player, id: "league-computer:fake:1" },
  ]) {
    assert.equal(leaguePlayerAvatarSeed(player), player.avatarSeed);
    assert.equal(
      leagueOpponentProgress({ ...profile, standing: { ...row, player } }),
      null,
    );
  }
  assert.equal(
    leaguePlayerAvatarSeed({ ...row.player, kind: "real", avatarSeed: "ba1:1:3:5" }),
    "ba1:1:3:5",
  );
});

test("generated profile uses the live standing and rejects stale route/account/access/week data", () => {
  const { social, params, row } = fixture();
  assert.equal(leagueOpponentProfile(social, params)?.standing, row);
  for (const route of [
    undefined,
    {},
    { ...params, id: social.league.items[1].player.id },
    { ...params, id: "missing" },
    { ...params, cohortId: "old" },
    { ...params, viewerId: "other" },
  ])
    assert.equal(leagueOpponentProfile(social, route), null);
  for (const connection of [
    { ...social.connection, configured: false },
    { ...social.connection, eligible: false },
    { ...social.connection, loading: true },
    { ...social.connection, error: "offline" },
    { ...social.connection, user: null },
    { ...social.connection, user: { ...social.connection.user, verified: false } },
    { ...social.connection, user: { ...social.connection.user, id: "other" } },
  ])
    assert.equal(leagueOpponentProfile({ ...social, connection }, params), null);
  for (const changes of [
    { own: null },
    { own: { listed: false } },
    { error: true },
    { syncError: true },
    { league: null },
    { league: { ...social.league, status: "unranked" as const } },
    { league: { ...social.league, cohortId: "new-cohort" } },
    { league: { ...social.league, items: [] } },
  ])
    assert.equal(leagueOpponentProfile({ ...social, ...changes }, params), null);
  assert.equal(
    leagueOpponentProfile(social, params, Date.parse(social.league.end)),
    null,
  );
  assert.equal(
    leagueOpponentProfile(social, params, Date.parse(social.league.start) - 1),
    null,
  );
  row.xp += 25;
  assert.equal(leagueOpponentProfile(social, params)?.standing.xp, row.xp);
});

test("all live league rows are pressable, retaining real and generated target kinds", () => {
  const { social, row } = fixture();
  const pressed: unknown[] = [];
  const render = compile(
    declaration("src/screens/Social.tsx", "LeagueStandings"),
    "LeagueStandings",
    {
      React,
      useTheme: () => ({ C: {} }),
      useLocale: () => ({ locale: "en" }),
      useIsFocused: () => true,
      useLayoutEffect: () => {},
      useLeagueSelfScroll: () => ({}),
      socialCopy,
      leagueStyles: {},
      leagueZoneMarkers,
      leaguePlayerAvatarSeed,
      ScrollView: "ScrollView",
      View: "View",
      StandingRow: "StandingRow",
      LeagueZoneDivider: "LeagueZoneDivider",
      RefreshControl: "RefreshControl",
    },
  );
  const tree = render({
    league: social.league,
    onPlayerPress: (player: unknown) => pressed.push(player),
  });
  const rows = find(tree, (element) => element.type === "StandingRow");
  assert.equal(rows.length, 15);
  assert.equal(rows[0].props.avatarSeed, leaguePlayerAvatarSeed(row.player));
  assert.equal(rows[1].props.avatarSeed, social.league.items[1].player.avatarSeed);
  rows[0].props.onPress();
  rows[1].props.onPress();
  assert.deepEqual(pressed, [row.player, social.league.items[1].player]);
});

test("league taps select normal stack profiles for generated, real, and own identities", () => {
  const { social, row, selfId } = fixture();
  const source = ts.createSourceFile(
    "Social.tsx",
    declaration("src/screens/Social.tsx", "League"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let callback: ts.Expression | undefined;
  const visit = (node: ts.Node) => {
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(source) === "onPlayerPress" &&
      node.initializer &&
      ts.isJsxExpression(node.initializer)
    )
      callback = node.initializer.expression;
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(callback);
  const destinations: unknown[] = [];
  const press = compile(`const press = ${callback.getText(source)};`, "press", {
    social,
    league: social.league,
    navigation: { navigate: (...args: unknown[]) => destinations.push(args) },
  });
  press(row.player);
  press(social.league.items[1].player);
  press({ ...row.player, kind: "real", id: selfId });
  assert.deepEqual(destinations, [
    [
      "LeagueOpponentProfile",
      { id: row.player.id, cohortId: social.league.cohortId, viewerId: selfId },
    ],
    ["PublicPlayerProfile", { id: social.league.items[1].player.id }],
    ["Progress"],
  ]);
  const app = ts.createSourceFile(
    "App.tsx",
    readFileSync("App.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const screens: string[] = [];
  const registered = (node: ts.Node) => {
    if (
      ts.isJsxSelfClosingElement(node) &&
      node.tagName.getText(app) === "Stack.Screen"
    ) {
      const name = node.attributes.properties.find(
        (attribute) =>
          ts.isJsxAttribute(attribute) && attribute.name.getText(app) === "name",
      );
      if (
        name &&
        ts.isJsxAttribute(name) &&
        name.initializer &&
        ts.isStringLiteral(name.initializer)
      )
        screens.push(name.initializer.text);
    }
    ts.forEachChild(node, registered);
  };
  registered(app);
  assert.ok(screens.includes("LeagueOpponentProfile"));
  assert.ok(screens.includes("PublicPlayerProfile"));
});

test("generated profile uses a full card, earned trophies and a local follow action without real social APIs", async () => {
  const { social, params, row } = fixture();
  const denied = () =>
    assert.fail("Generated profile attempted a real-player network request or mutation");
  const guardedSocial = {
    ...social,
    opponentFollows: {
      items: [],
      ready: true,
      error: null,
      setFollowing: async (profile: unknown, desired: boolean) => {
        followed.push([profile, desired]);
      },
    },
    network: new Proxy({}, { get: denied }),
    refresh: denied,
  };
  const followed: unknown[] = [];
  const effects: (() => unknown)[] = [];
  const timers: { callback: () => void; delay: number }[] = [];
  const options: unknown[] = [];
  const destinations: unknown[] = [];
  let now = Date.now();
  const render = compile(
    declaration("src/screens/LeagueOpponentProfile.tsx", "LeagueOpponentProfile"),
    "LeagueOpponentProfile",
    {
      React,
      useTheme: () => ({ C: {}, s: {} }),
      useLocale: () => ({ locale: "en" }),
      useWindowDimensions: () => ({ fontScale: 1 }),
      useSocial: () => guardedSocial,
      useRef: (value: unknown) => ({ current: value }),
      useState: () => [
        now,
        (value: number) => {
          now = value;
        },
      ],
      useEffect: (effect: () => unknown) => effects.push(effect),
      leagueOpponentProfile,
      leagueOpponentProgress,
      validFollowedOpponent,
      leaguePlayerAvatarSeed,
      leagueTierForId,
      leagueTitle,
      socialCopy,
      setTimeout: (callback: () => void, delay: number) => {
        timers.push({ callback, delay });
        return 1;
      },
      clearTimeout: () => {},
      Page: "Page",
      Button: "Button",
      ProfileFollowButton: "ProfileFollowButton",
      Pressable: "Pressable",
      Text: "Text",
      View: "View",
      PublicPlayerIdentity: "PublicPlayerIdentity",
      PublicPlayerProgress: "PublicPlayerProgress",
      LeagueEmblem: "LeagueEmblem",
      styles: {},
    },
  );
  const draw = (routeParams = params) =>
    render({
      route: { params: routeParams },
      navigation: {
        setOptions: (value: unknown) => options.push(value),
        push: (...args: unknown[]) => destinations.push(args),
      },
    });
  const tree = draw();
  effects.splice(0).forEach((effect) => effect());
  assert.deepEqual(options, [{ title: row.player.name }]);
  const identity = find(tree, (element) => element.type === "PublicPlayerIdentity")[0];
  const progress = leagueOpponentProgress(leagueOpponentProfile(social, params)!);
  assert.deepEqual(identity.props, {
    name: row.player.name,
    handle: "",
    avatarSeed: leaguePlayerAvatarSeed(row.player),
    card: progress?.playerCard,
    totalXp: row.xp,
  });
  assert.deepEqual(
    find(tree, (element) => element.type === "PublicPlayerProgress")[0].props.progress,
    progress,
  );
  assert.equal(
    find(tree, (element) =>
      ["Button", "ProfileFollowButton", "Pressable"].includes(element.type),
    ).length,
    3,
  );
  const connections = find(tree, (element) => element.type === "Pressable");
  assert.deepEqual(
    connections.map((element) => element.props.accessibilityLabel),
    ["— Following", "— Followers"],
  );
  for (const connection of connections) {
    assert.notEqual(connection.props.disabled, true);
    connection.props.onPress();
  }
  assert.deepEqual(
    destinations,
    ["following", "followers"].map((kind) => [
      "PlayerConnections",
      {
        kind,
        playerId: row.player.id,
        name: row.player.name,
        cohortId: params.cohortId,
        viewerId: params.viewerId,
      },
    ]),
  );
  find(tree, (element) => element.type === "ProfileFollowButton")[0].props.onPress();
  await Promise.resolve();
  assert.deepEqual(followed, [[leagueOpponentProfile(social, params), true]]);
  assert.equal(
    find(
      draw({ ...params, viewerId: "old-viewer" }),
      (element) => element.type === "PublicPlayerIdentity",
    ).length,
    0,
  );
  assert.equal(timers.length, 1);
  assert.ok(timers[0].delay > 0 && timers[0].delay <= 7 * 86400000);
  now = Date.parse(social.league.end);
  assert.equal(
    find(draw(), (element) => element.type === "PublicPlayerIdentity").length,
    0,
  );
});
