import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { leaguePlayerAvatarSeed } from "../src/social/leagueOpponentAvatar";
import ts from "typescript";
import { initialData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { socialCopy, leagueTitle } from "../src/i18n/social";
import { weeklyPractice } from "../src/social/achievements";
import { createLeaguePreview } from "../src/social/leaguePreview";
import {
  leagueZoneMarkers,
  sharedLeaguePresentation,
} from "../src/social/leaguePresentation";
import {
  hasUnsubmittedPractice,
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
  const names = ["League", "LeagueDevelopmentPreview", "LeagueStandings", "StandingRow"];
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
    fixtureLoads = 0,
    cursor = 0;
  let activeHooks: any[] = [];
  const hooks = new Map<string, any[]>();
  let refresh = () => {
    refreshes++;
  };
  let focused = true;
  let user: { id: string; verified: boolean; email: string } | null = null;
  const denied = () => {
    throw Error("Preview attempted an external action");
  };
  const effect = (run: () => void, deps: unknown[]) => {
    const index = cursor++;
    const previous = activeHooks[index];
    if (!previous || deps.some((item, i) => !Object.is(item, previous[i]))) {
      activeHooks[index] = deps;
      run();
    }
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
      assert.equal(path, "../social/leaguePreview");
      fixtureLoads++;
      return { createLeaguePreview };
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
      connection: {
        eligible: true,
        configured: true,
        loading: false,
        error: "",
        user,
      },
      own: null,
      league: null,
      loading: false,
      error: false,
      syncError: false,
      refresh,
      network: new Proxy({}, { get: denied }),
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
    sharedLeaguePresentation,
    leagueZoneMarkers,
    socialCopy,
    leagueTitle,
    trainingDestination: denied,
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
    get fixtureLoads() {
      return fixtureLoads;
    },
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

test("a guest can enter and close the local preview without account, training or extra refreshes", () => {
  const app = harness(true);
  const props = {
    navigation: {
      setOptions: () => {},
      navigate: () => {
        throw Error("Unexpected navigation");
      },
    },
  };
  const initial = app.render("League", props);
  const initialRefreshes = app.refreshes;
  find(initial, (element) => element.props.label === "Preview league")[0].props.onPress();
  const preview = app.render("League", props);
  assert.equal((preview.type as Function).name, "LeagueDevelopmentPreview");
  app.changeRefreshCallback();
  app.render("League", props);
  assert.equal(
    app.refreshes,
    initialRefreshes,
    "live refreshes stay suppressed during preview",
  );
  const content = app.render("LeagueDevelopmentPreview", preview.props);
  assert.equal(app.fixtureLoads, 1);
  assert.ok(
    find(
      content,
      (element) =>
        element.type === "Text" &&
        element.children.includes("Preview · sample standings"),
    ).length,
  );
  const standings = find(
    content,
    (element) =>
      typeof element.type === "function" && element.type.name === "LeagueStandings",
  )[0];
  assert.equal(standings.props.onRefresh, undefined);
  assert.equal(typeof standings.props.onPlayerPress, "function");
  find(content, (element) => element.props.label === "Close preview")[0].props.onPress();
  const restored = app.render("League", props);
  assert.equal(find(restored, (element) => element.props.label === "Sign in").length, 1);
  assert.equal(app.refreshes, initialRefreshes);
  app.assertUntouched();
});

test("leaving the League or changing account exits its local preview", () => {
  for (const change of ["focus", "account"]) {
    const app = harness(true);
    const props = { navigation: { setOptions: () => {} } };
    const initial = app.render("League", props);
    find(
      initial,
      (element) => element.props.label === "Preview league",
    )[0].props.onPress();
    app.render("League", props);
    if (change === "focus") app.focused = false;
    else
      app.user = {
        id: "synthetic-other-account",
        verified: true,
        email: "other@example.invalid",
      };
    app.render("League", props);
    const restored = app.render("League", props);
    assert.notEqual(
      typeof restored.type === "function" ? restored.type.name : restored.type,
      "LeagueDevelopmentPreview",
    );
    app.assertUntouched();
  }
});

test("production exposes neither entry nor fixture, including a direct preview render", () => {
  const app = harness(false);
  const screen = app.render("League", { navigation: { setOptions: () => {} } });
  assert.equal(
    find(screen, (element) => element.props.label === "Preview league").length,
    0,
  );
  assert.equal(app.render("LeagueDevelopmentPreview", { onClose: () => {} }), null);
  assert.equal(app.fixtureLoads, 0);
  app.assertUntouched();
});

test("sample standings share real zone rendering while every profile row is inert", () => {
  const app = harness(true);
  const fixture = createLeaguePreview(new Date("2026-12-12T20:00:00Z"));
  const list = app.render("LeagueStandings", { ...fixture, preview: true });
  assert.equal(list.props.refreshControl, undefined);
  const rows = find(
    list,
    (element) =>
      typeof element.type === "function" && element.type.name === "StandingRow",
  );
  assert.equal(rows.length, 15);
  assert.equal(rows.filter((row) => row.props.self).length, 1);
  assert.equal(find(list, (element) => element.type === "LeagueZoneDivider").length, 2);
  for (const row of rows) {
    const rendered = app.render("StandingRow", row.props);
    assert.equal(rendered.props.onPress, undefined);
    assert.equal(rendered.props.disabled, true);
    assert.equal(rendered.props.accessibilityRole, undefined);
    assert.equal(
      find(
        rendered,
        (element) => element.type === "Text" && element.children.includes("You"),
      ).length,
      0,
      "the self identity remains spoken without repeating a visible label",
    );
  }
  assert.ok(
    fixture.league.items.every(
      (row) => row.player.id.startsWith("preview-") && !row.player.listed,
    ),
  );
  assert.deepEqual(fixture.league.history, []);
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

test("each preview player opens a local sample profile and Back retains the standings", () => {
  const app = harness(true);
  const props = { onClose: () => {} };
  const initial = app.render("LeagueDevelopmentPreview", props);
  const standings = find(
    initial,
    (element) =>
      typeof element.type === "function" && element.type.name === "LeagueStandings",
  )[0];
  const league = standings.props.league;
  const list = app.render("LeagueStandings", standings.props);
  const rows = find(
    list,
    (element) =>
      typeof element.type === "function" && element.type.name === "StandingRow",
  );
  for (const row of rows) {
    const control = app.render("StandingRow", row.props);
    assert.equal(control.props.disabled, false);
    assert.equal(control.props.accessibilityRole, "button");
    control.props.onPress();
    const profile = app.render("LeagueDevelopmentPreview", props);
    assert.ok(
      find(
        profile,
        (element) =>
          element.type === "Text" &&
          element.children.includes("Preview · sample profile"),
      ).length,
    );
    const identity = find(
      profile,
      (element) => element.type === "PublicPlayerIdentity",
    )[0];
    assert.equal(identity.props.name, row.props.name);
    assert.equal(identity.props.handle, league.items[row.props.rank - 1].player.handle);
    if (row.props.rank === 1) {
      assert.equal(identity.props.name, "Sample player 1");
      assert.equal(identity.props.handle, "preview_1");
    }
    const retained = find(
      profile,
      (element) =>
        typeof element.type === "function" && element.type.name === "LeagueStandings",
    )[0];
    assert.equal(
      retained.props.league,
      league,
      "the existing list stays mounted with the same fixture",
    );
    assert.ok(
      find(
        profile,
        (element) =>
          element.props.pointerEvents === "none" &&
          element.props.accessibilityElementsHidden,
      ).length,
    );
    const actions = find(profile, (element) => element.type === "Link").map(
      (element) => element.props.label,
    );
    assert.deepEqual(actions, ["Close preview", "Back to standings"]);
    find(
      profile,
      (element) => element.props.label === "Back to standings",
    )[0].props.onPress();
    const restored = app.render("LeagueDevelopmentPreview", props);
    assert.equal(
      find(restored, (element) => element.type === "PublicPlayerIdentity").length,
      0,
    );
    assert.equal(
      find(
        restored,
        (element) =>
          typeof element.type === "function" && element.type.name === "LeagueStandings",
      )[0].props.league,
      league,
    );
  }
  assert.equal(app.fixtureLoads, 1);
  assert.equal(app.refreshes, 0);
  app.assertUntouched();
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
  const rows = find(list, (element) => typeof element.type === "function" && element.type.name === "StandingRow");
  assert.equal(rows.length, 15);
  assert.equal(rows[0].props.name, "Alex Rivera");
  assert.equal(typeof rows[0].props.onPress, "function");
  assert.equal(typeof rows[1].props.onPress, "function");
  rows[0].props.onPress();
  rows[1].props.onPress();
  assert.deepEqual(tapped, [fixture.league.items[0].player, fixture.league.items[1].player]);
  app.assertUntouched();
});
