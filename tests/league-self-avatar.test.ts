import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  initialAvatarIdentity,
  parseAvatarSeed,
  type AvatarIdentity,
} from "../src/avatar/preset";
import { leagueSelfAvatarSeed } from "../src/avatar/leagueSelfAvatar";
import type { LocalSnapshot } from "../src/features/localStoreCore";
import { createLeaguePreview } from "../src/social/leaguePreview";
import { leaguePlayerAvatarSeed } from "../src/social/leagueOpponentAvatar";
import { leagueZoneMarkers } from "../src/social/leaguePresentation";
import { socialCopy } from "../src/i18n/social";

type Element = { type: string; props: Record<string, any>; children: any[] };
const React = {
  createElement: (type: string, props: object, ...children: any[]): Element => ({
    type,
    props: props ?? {},
    children,
  }),
};
function find(root: any, type: string): Element[] {
  if (Array.isArray(root)) return root.flatMap((child) => find(child, type));
  if (!root?.type) return [];
  return [...(root.type === type ? [root] : []), ...find(root.children, type)];
}
function compile(file: string, name: string, scope: Record<string, unknown>) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const declaration = source.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
  );
  assert.ok(declaration);
  const script = ts.transpileModule(declaration.getText(source).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${script}; return ${name};`)(
    ...Object.values(scope),
  );
}
const own = "synthetic-owner-a";
const explicit: AvatarIdentity = {
  ...initialAvatarIdentity(),
  chosen: true,
  owner: own,
  preset: { skin: 5, hair: 4, jersey: 3 },
};
const snapshot = (data = explicit): LocalSnapshot<AvatarIdentity> => ({
  data,
  ready: true,
  resetting: false,
  error: null,
});

test("only the verified same-account explicit preset overrides stale League data", () => {
  assert.equal(leagueSelfAvatarSeed(own, own, own, snapshot()), "ba1:5:4:3");
  const cloud = "ba1:0:1:2";
  for (const saved of [
    snapshot(initialAvatarIdentity()),
    snapshot({ ...explicit, owner: null }),
    snapshot({ ...explicit, owner: "synthetic-owner-b" }),
    snapshot({ ...explicit, mode: "photo" }),
    { ...snapshot(), ready: false },
    { ...snapshot(), resetting: true },
    { ...snapshot(), error: "read/write/reset failed" },
  ])
    assert.equal(leagueSelfAvatarSeed(cloud, own, own, saved), cloud);
  assert.equal(leagueSelfAvatarSeed(cloud, own, null, snapshot()), cloud);
  assert.equal(
    leagueSelfAvatarSeed(cloud, "synthetic-owner-b", "synthetic-owner-b", snapshot()),
    cloud,
  );
  assert.equal(leagueSelfAvatarSeed(cloud, own, "synthetic-owner-b", snapshot()), cloud);
  assert.equal(
    leagueSelfAvatarSeed(cloud, own, own, snapshot()),
    "ba1:5:4:3",
    "A → B → A restores only A's choice",
  );
});

test("the actual own avatar component fences account verification, loading and access changes", () => {
  let connection = {
    configured: true,
    eligible: true,
    loading: false,
    error: "",
    user: { id: own, verified: true } as { id: string; verified: boolean } | null,
  };
  const render = compile("src/components/LeagueSelfAvatar.tsx", "LeagueSelfAvatar", {
    React,
    playerAvatarStore: { useStore: () => snapshot() },
    useSocial: () => ({ connection }),
    leagueSelfAvatarSeed,
    SocialAvatar: "SocialAvatar",
  });
  const props = { name: "Synthetic player", owner: own, avatarSeed: own, size: 60 };
  assert.equal(render(props).props.avatarSeed, "ba1:5:4:3");
  assert.equal(render(props).props.fallback, "initial");
  const accepted = connection;
  for (const patch of [
    { configured: false },
    { eligible: false },
    { loading: true },
    { error: "account unavailable" },
    { user: { id: own, verified: false } },
    { user: null },
    { user: { id: "synthetic-owner-b", verified: true } },
  ]) {
    connection = { ...accepted, ...patch };
    assert.equal(render(props).props.avatarSeed, own);
  }
});

test("actual League rows reserve local state for the real self and never mount it in previews", () => {
  const scope = {
    React,
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale: "en" }),
    useIsFocused: () => true,
    useLeagueSelfScroll: () => ({}),
    useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
    leagueZoneMarkers,
    leaguePlayerAvatarSeed,
    socialCopy,
    leagueStyles: {},
    ScrollView: "ScrollView",
    View: "View",
    StandingRow: "StandingRow",
    LeagueZoneDivider: "LeagueZoneDivider",
    RefreshControl: "RefreshControl",
    Pressable: "Pressable",
    Text: "Text",
    Medal: "Medal",
    SocialAvatar: "SocialAvatar",
    LeagueSelfAvatar: "LeagueSelfAvatar",
  };
  const renderList = compile("src/screens/Social.tsx", "LeagueStandings", scope);
  const renderRow = compile("src/screens/Social.tsx", "StandingRow", scope);
  const { league, selfId } = createLeaguePreview();
  league.items[0].player = {
    ...league.items[0].player,
    kind: "computer",
    id: "league-computer:12345678-1234-1234-1234-123456789abc:1",
  };
  league.items[1].player.avatarSeed = "ba1:1:2:3";
  const ownPlayer = league.items.find((row) => row.player.id === selfId)!.player;
  ownPlayer.name = "Morgan Sample";
  ownPlayer.handle = "chris";
  league.items[2].player.handle = "";
  league.items[2].player.name = "Amari Sample";
  const rows = find(renderList({ league, selfId }), "StandingRow");
  assert.equal(rows.filter((row) => row.props.avatarOwner).length, 1);
  const self = rows.find((row) => row.props.self)!;
  assert.equal(self.props.avatarOwner, selfId);
  const ownAvatar = find(renderRow(self.props), "LeagueSelfAvatar")[0];
  assert.equal(
    ownAvatar.props.name,
    "chris",
    "initial uses username rather than display name",
  );
  assert.equal(self.props.name, "Morgan Sample", "display name remains unchanged");
  assert.equal(rows[0].props.avatarSeed, "ba1:2:2:0");
  assert.equal(rows[1].props.avatarSeed, "ba1:1:2:3");
  const missingHandleAvatar = find(renderRow(rows[2].props), "SocialAvatar")[0];
  assert.equal(missingHandleAvatar.props.name, "Amari Sample");
  assert.equal(missingHandleAvatar.props.fallback, "initial");
  for (const row of rows.filter((row) => !row.props.self))
    assert.equal(find(renderRow(row.props), "LeagueSelfAvatar").length, 0);
  for (const row of find(renderList({ league, selfId, preview: true }), "StandingRow")) {
    assert.equal(row.props.avatarOwner, undefined);
    assert.equal(find(renderRow(row.props), "LeagueSelfAvatar").length, 0);
  }
  const computerSelf = find(
    renderList({ league, selfId: league.items[0].player.id }),
    "StandingRow",
  )[0];
  assert.equal(computerSelf.props.avatarOwner, undefined);
});

test("profiles default to a question mark while League explicitly uses one uppercase username letter", () => {
  const render = compile("src/components/SocialAvatar.tsx", "SocialAvatar", {
    React,
    useTheme: () => ({ C: {} }),
    parseAvatarSeed,
    PlayerAvatar: "PlayerAvatar",
    Text: "Text",
    View: "View",
    systemFontFamily: "System",
  });
  for (const avatarSeed of [
    undefined,
    own,
    "https://example.invalid/photo.png",
    "ba1:6:0:0",
  ]) {
    const tree = render({ name: "Synthetic player", avatarSeed });
    assert.equal(find(tree, "PlayerAvatar").length, 0);
    assert.deepEqual(find(tree, "Text")[0].children, ["?"]);
  }
  const tree = render({ name: "Synthetic player", avatarSeed: "ba1:5:4:3" });
  assert.deepEqual(find(tree, "PlayerAvatar")[0].props.preset, explicit.preset);
  for (const [name, expected] of [
    ["chris tian", "C"],
    [" @chris ", "C"],
    ["éclair", "É"],
    ["𐐨synthetic", "𐐀"],
    ["Amari Sample", "A"],
    ["", "?"],
  ]) {
    const initial = render({ name, fallback: "initial" });
    assert.deepEqual(find(initial, "Text")[0].children, [expected]);
  }
  const explicitLeague = render({
    name: "chris",
    fallback: "initial",
    avatarSeed: "ba1:5:4:3",
  });
  assert.equal(find(explicitLeague, "Text").length, 0);
  assert.deepEqual(find(explicitLeague, "PlayerAvatar")[0].props.preset, explicit.preset);
});
