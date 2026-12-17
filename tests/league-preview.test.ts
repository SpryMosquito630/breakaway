import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { leaguePlayerAvatarSeed } from "../src/social/leagueOpponentAvatar";
import ts from "typescript";
import { initialData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { socialCopy, leagueTitle } from "../src/i18n/social";
import { weeklyPractice } from "../src/social/achievements";
import { createLeaguePreview } from "./helpers/leagueFixture";
import {
  leagueZoneMarkers,
  sharedLeaguePresentation,
} from "../src/social/leaguePresentation";
import {
  hasUnsubmittedPractice,
  hasWeeklySharedPractice,
  leagueSavePending,
  leagueScreenState,
} from "../src/social/leagueScreenState";

type Element = { type: string | Function; props: Record<string, any>; children: any[] };
function find(root: any, predicate: (element: Element) => boolean): Element[] {
  if (Array.isArray(root)) return root.flatMap((child) => find(child, predicate));
  if (!root || typeof root !== "object" || !root.type) return [];
  return [...(predicate(root) ? [root] : []), ...find(root.children, predicate)];
}

/** Render the actual screen functions; all account, storage and transport edges are denied. */
function harness(debug: boolean, locale = "en") {
  const source = ts.createSourceFile(
    "social.tsx",
    readFileSync("src/screens/Social.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const names = ["League", "LeagueStandings", "StandingRow"];
  const declarations = source.statements.filter(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && names.includes(node.name?.text ?? ""),
  );
  assert.equal(declarations.length, names.length);
  const script = ts.transpileModule(
    declarations.map((node) => node.getText(source).replace(/^export /, "")).join("\n"),
    {
      compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  const data = initialData();
  const before = JSON.stringify(data);
  let refreshes = 0,
    cursor = 0;
  let activeHooks: any[] = [];
  const hooks = new Map<string, any[]>();
  let refresh = () => {
    refreshes++;
  };
  let focused = true;
  let user: { id: string; verified: boolean; email: string } | null = null;
  const denied = () => {
    throw Error("League attempted an unauthorized external action");
  };
  const effect = (run: () => void, deps: unknown[]) => {
    const index = cursor++;
    const previous = activeHooks[index];
    if (!previous || deps.some((item, i) => !Object.is(item, previous[i]))) {
      activeHooks[index] = deps;
      run();
    }
  };
  const social: any = {
    connection: {
      eligible: true, configured: true, loading: false, error: "", user: null,
    },
    own: null, league: null, loading: false, error: false, syncError: false,
    network: new Proxy({}, { get: denied }),
  };
  const scope = {
    React: {
      createElement: (
        type: Element["type"],
        props: Element["props"],
        ...children: any[]
      ): Element => ({ type, props: props ?? {}, children }),
      Fragment: "Fragment",
    },
    __DEV__: debug,
    require: (path: string) => {
      assert.equal(path, "../../assets/leagues/states/weekly-idle-ranking.png");
      return "weekly-idle-ranking";
    },
    useState: (initial: any) => {
      const index = cursor++;
      const state = activeHooks;
      if (!(index in state))
        state[index] = typeof initial === "function" ? initial() : initial;
      return [
        state[index],
        (next: any) => {
          state[index] = next;
        },
      ];
    },
    useRef: (initial: any) => {
      const index = cursor++;
      return (activeHooks[index] ??= { current: initial });
    },
    useEffect: effect,
    useLayoutEffect: effect,
    useTheme: () => ({ C: {}, s: {} }),
    leaguePlayerAvatarSeed,
    useLocale: () => ({ locale }),
    useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
    useApp: () => ({
      data,
      savedData: data,
      catalog: drills,
      update: denied,
      reset: denied,
      retry: denied,
    }),
    useSocial: () => ({
      ...social,
      connection: { ...social.connection, user },
      refresh,
    }),
    useIsFocused: () => focused,
    useLeagueSelfScroll: () => ({
      scrollKey: "synthetic-scroll-key",
      scrollRef: { current: null },
      onViewportLayout: () => {},
      onContentSizeChange: () => {},
      onScrollBeginDrag: () => {},
      onSelfLayout: () => {},
    }),
    weeklyPractice,
    leagueScreenState,
    leagueSavePending,
    hasUnsubmittedPractice,
    hasWeeklySharedPractice,
    sharedLeaguePresentation,
    leagueZoneMarkers,
    socialCopy,
    leagueTitle,
    trainingDestination: (screen: string) => ({ screen }),
    leagueStyles: {},
    View: "View",
    Text: "Text",
    Pressable: "Pressable",
    ScrollView: "ScrollView",
    RefreshControl: "RefreshControl",
    ActivityIndicator: "ActivityIndicator",
    Button: "Button",
    Link: "Link",
    Image: "Image",
    Clock3: "Clock3",
    RefreshCw: "RefreshCw",
    LeagueTierRail: "LeagueTierRail",
    LeagueJourney: "LeagueJourney",
    LeagueZoneDivider: "LeagueZoneDivider",
    Medal: "Medal",
    SocialAvatar: "SocialAvatar",
    PublicPlayerIdentity: "PublicPlayerIdentity",
    PublicPlayerProgress: "PublicPlayerProgress",
    Page: "Page",
    StyleSheet: { absoluteFill: { position: "absolute" } },
  };
  const functions = new Function(
    ...Object.keys(scope),
    `${script}; return { ${names.join(", ")} };`,
  )(...Object.values(scope));
  return {
    render(name: string, props: any) {
      cursor = 0;
      activeHooks = hooks.get(name) ?? [];
      hooks.set(name, activeHooks);
      return functions[name](props);
    },
    assertUntouched() {
      assert.equal(JSON.stringify(data), before);
    },
    get refreshes() {
      return refreshes;
    },
    social,
    get data() { return data; },
    changeRefreshCallback() {
      refresh = () => {
        refreshes++;
      };
    },
    set focused(next: boolean) {
      focused = next;
    },
    set user(next: typeof user) {
      user = next;
    },
  };
}


const navigation = () => {
  const destinations: unknown[][] = [];
  const titles: string[] = [];
  return {
    destinations, titles,
    navigate: (...args: unknown[]) => destinations.push(args),
    setOptions: ({ title }: { title: string }) => titles.push(title),
  };
};
function visibleText(tree: Element) {
  return find(tree, (element) => element.type === "Text")
    .flatMap((element) => element.children).filter((value) => typeof value === "string");
}
function standingLists(tree: Element) {
  return find(tree, (element) => typeof element.type === "function" && element.type.name === "LeagueStandings");
}
function admit(app: ReturnType<typeof harness>, league = createLeaguePreview().league) {
  app.user = { id: "preview-self", verified: true, email: "player@example.invalid" };
  app.social.own = { listed: true };
  app.social.league = league;
  return league;
}
function emptyWeek() {
  const { league } = createLeaguePreview();
  return {
    ...league, status: "unranked" as const, cohortId: null,
    personalRank: null, personalXp: 0, participantCount: 0,
    items: [], promotionCount: 0, demotionCount: 0,
    promotionRankEnd: null, demotionRankStart: null,
  };
}

test("development and release guests see only official account entry in English and Spanish", () => {
  for (const debug of [true, false]) for (const locale of ["en", "es"] as const) {
    const app = harness(debug, locale);
    const nav = navigation();
    const tree = app.render("League", { navigation: nav });
    const buttons = find(tree, (element) => element.type === "Button");
    assert.deepEqual(buttons.map((button) => button.props.label), [socialCopy("signIn", locale)]);
    buttons[0].props.onPress();
    assert.deepEqual(nav.destinations, [["SocialAccount"]]);
    assert.ok(visibleText(tree).includes(socialCopy("signInToLeague", locale)));
    assert.deepEqual(nav.titles, [socialCopy("league", locale)]);
    assert.equal(standingLists(tree).length, 0);
    assert.equal(app.refreshes, 1);
    app.assertUntouched();
  }
});

test("account verification and profile visibility remain prerequisites even with a returned cohort", () => {
  for (const prerequisite of ["verification", "profile", "privacy"]) {
    const app = harness(true);
    admit(app);
    if (prerequisite === "verification") app.user = { id: "preview-self", verified: false, email: "p@example.invalid" };
    if (prerequisite === "profile") app.social.own = null;
    if (prerequisite === "privacy") app.social.own = { listed: false };
    const tree = app.render("League", { navigation: navigation() });
    assert.equal(standingLists(tree).length, 0);
    const key = prerequisite === "verification" ? "continueVerification" : prerequisite === "profile" ? "createPlayerProfile" : "joinLeague";
    assert.deepEqual(find(tree, (element) => element.type === "Button").map((button) => button.props.label), [socialCopy(key, "en")]);
    app.assertUntouched();
  }
});

test("an unexpected empty official week offers retry without inventing membership or demanding training", () => {
  const app = harness(true);
  const league = admit(app, emptyWeek());
  const before = JSON.stringify(league);
  const nav = navigation();
  const tree = app.render("League", { navigation: nav });
  assert.equal(standingLists(tree).length, 0);
  assert.ok(visibleText(tree).includes(socialCopy("publicLoadError", "en")));
  const buttons = find(tree, (element) => element.type === "Button");
  assert.deepEqual(buttons.map((button) => button.props.label), [socialCopy("retry", "en")]);
  buttons[0].props.onPress();
  assert.deepEqual(nav.destinations, []);
  assert.equal(JSON.stringify(league), before);
  app.assertUntouched();
});

test("loading, synchronization and errors never substitute sample standings or training prompts", () => {
  for (const state of ["loading", "syncing", "syncError", "error", "missing", "unavailable", "ineligible"]) {
    const app = harness(true);
    admit(app, emptyWeek());
    if (state === "loading") app.social.loading = true;
    if (state === "syncing") app.social.syncing = true;
    if (state === "syncError") app.social.syncError = true;
    if (state === "error") app.social.error = true;
    if (state === "missing") app.social.league = null;
    if (state === "unavailable") app.social.connection.configured = false;
    if (state === "ineligible") app.social.connection.eligible = false;
    const tree = app.render("League", { navigation: navigation() });
    assert.equal(standingLists(tree).length, 0, state);
    const labels = find(tree, (element) => element.type === "Button").map((button) => button.props.label);
    assert.ok(!labels.includes("Start training"), state);
    assert.ok(labels.every((label) => !/preview|sample/i.test(label)), state);
    if (["syncError", "error", "missing"].includes(state)) {
      assert.deepEqual(labels, [socialCopy("retry", "en")]);
      const before = app.refreshes;
      find(tree, (element) => element.props.label === socialCopy("retry", "en"))[0].props.onPress();
      assert.equal(app.refreshes, before + 1);
    }
    if (["loading", "syncing"].includes(state)) assert.equal(find(tree, (element) => element.type === "ActivityIndicator").length, 1);
    app.assertUntouched();
  }
});

test("a zero-training player sees official standings immediately with zero earned XP", () => {
  const app = harness(false);
  const league = createLeaguePreview().league;
  league.personalXp = 0;
  const own = league.items.find((row) => row.player.id === "preview-self")!;
  own.xp = 0;
  own.player.weeklyXp = 0;
  admit(app, league);
  const before = JSON.stringify(league);
  const tree = app.render("League", { navigation: navigation() });
  assert.equal(standingLists(tree).length, 1);
  assert.equal(standingLists(tree)[0].props.league, league);
  assert.equal(league.personalXp, 0);
  assert.equal(JSON.stringify(league), before);
  assert.ok(!find(tree, (element) => element.type === "Button").some((button) => button.props.label === "Start training"));
  app.assertUntouched();
});

test("official server cohort stays authoritative and routes self, computer and real profiles correctly", () => {
  const app = harness(true);
  const league = admit(app);
  league.cohortId = "12345678-1234-1234-1234-123456789abc";
  league.items[0].player = { ...league.items[0].player, kind: "computer", id: `league-computer:${league.cohortId}:1`, name: "Alex Rivera" };
  const before = JSON.stringify(league);
  const nav = navigation();
  const tree = app.render("League", { navigation: nav });
  const list = standingLists(tree)[0];
  assert.equal(list.props.league, league);
  assert.equal(list.props.selfId, "preview-self");
  assert.equal(nav.titles.at(-1), leagueTitle(sharedLeaguePresentation(league).tier, "en"));
  for (const index of [7, 0, 1]) list.props.onPlayerPress(league.items[index].player);
  assert.deepEqual(nav.destinations, [
    ["Progress"],
    ["LeagueOpponentProfile", { id: league.items[0].player.id, cohortId: league.cohortId, viewerId: "preview-self" }],
    ["PublicPlayerProfile", { id: league.items[1].player.id }],
  ]);
  assert.equal(JSON.stringify(league), before);
  app.changeRefreshCallback();
  app.render("League", { navigation: nav });
  assert.equal(app.refreshes, 2);
  app.assertUntouched();
});

test("the spoken self label remains localized and preserves the row's action", () => {
  const app = harness(true, "es");
  const onPress = () => {};
  const row = app.render("StandingRow", {
    name: "Nombre largo del jugador",
    xp: 120,
    rank: 8,
    self: true,
    onPress,
  });
  assert.equal(
    find(row, (element) => element.type === "Text" && element.children.includes("Tú"))
      .length,
    0,
  );
  assert.match(row.props.accessibilityLabel, /Tú, Nombre largo del jugador/);
  assert.equal(row.props.onPress, onPress);
  assert.equal(row.props.disabled, false);
});

test("computer and real opponents both open their matching profiles from standings", () => {
  const app = harness(false);
  const fixture = createLeaguePreview();
  fixture.league.items[0].player = {
    ...fixture.league.items[0].player,
    kind: "computer",
    id: "league-computer:12345678-1234-1234-1234-123456789abc:1",
    name: "Alex Rivera",
    handle: "",
    listed: false,
  };
  const tapped: unknown[] = [];
  const list = app.render("LeagueStandings", {
    ...fixture,
    onPlayerPress: (player: unknown) => tapped.push(player),
  });
  const rows = find(
    list,
    (element) =>
      typeof element.type === "function" && element.type.name === "StandingRow",
  );
  assert.equal(rows.length, 15);
  assert.equal(rows[0].props.name, "Alex Rivera");
  assert.equal(typeof rows[0].props.onPress, "function");
  assert.equal(typeof rows[1].props.onPress, "function");
  rows[0].props.onPress();
  rows[1].props.onPress();
  assert.deepEqual(tapped, [
    fixture.league.items[0].player,
    fixture.league.items[1].player,
  ]);
  app.assertUntouched();
});
