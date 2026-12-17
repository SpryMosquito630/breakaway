import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { profileSkills } from "../src/domain/skillProfile";
import { initialData, positions } from "../src/domain/model";
import { skillProfile } from "../src/domain/skillProfile";
import { playerCardRatings } from "../src/domain/playerCardRatings";
import { deriveProgression } from "../src/progression/engine";
import { initialAvatarIdentity, restoreAvatarIdentity } from "../src/avatar/preset";
import { createLocalStoreCore } from "../src/features/localStoreCore";
import { leagueSelfAvatarSeed } from "../src/avatar/leagueSelfAvatar";
import { positionLabel } from "../src/i18n/domainLabels";
import { socialCopy, leagueTierName } from "../src/i18n/social";
import { trackCopy, trackTitle } from "../src/i18n/achievementTracks";
import {
  playerCardCoverageLabel,
  playerCardOverallLabel,
  playerCardStartingLabel,
  playerCardStatus,
} from "../src/i18n/playerCard";
import { skillNames, skillShortNames, progressTemplate } from "../src/i18n/progressCopy";
import { leagueTierForId } from "../src/social/practiceLeague";
import { publicEarnedTracks } from "../src/social/publicProfilePresentation";
import { playerDisplayName } from "../src/social/profileCreation";
import { createLeaguePreview } from "./helpers/leagueFixture";
import type { SharedPlayerProgress } from "../src/social/networkTypes";

type Element = { type: string; props: Record<string, any>; children: any[] };
function find(root: any, predicate: (element: Element) => boolean): Element[] {
  if (Array.isArray(root)) return root.flatMap((child) => find(child, predicate));
  if (!root || typeof root !== "object" || !root.type) return [];
  return [...(predicate(root) ? [root] : []), ...find(root.children, predicate)];
}
const texts = (root: any) =>
  find(root, (element) => element.type === "Text")
    .flatMap((element) => element.children.flat())
    .filter((value) => typeof value === "string" || typeof value === "number");
function declaration(file: string, name: string) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const node = source.statements.find((node) =>
    ts.isFunctionDeclaration(node)
      ? node.name?.text === name
      : ts.isVariableStatement(node) &&
        node.declarationList.declarations.some(
          (declaration) => declaration.name.getText(source) === name,
        ),
  );
  assert.ok(node, `${file} must define ${name}`);
  return node.getText(source).replace(/^export /, "");
}
function render(
  name:
    | "PublicPlayerIdentity"
    | "PublicPlayerProgress"
    | "ProgressPlayerCard"
    | "ProfileSocial",
  props: any,
  locale = "en",
  fontScale = 1,
  overrides: Record<string, unknown> = {},
) {
  const code = `${declaration("src/components/ProgressPlayerCard.tsx", "createPlayerCardStyles")}\n${declaration(`src/components/${name}.tsx`, name)}`;
  const script = ts.transpileModule(code, {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const denied = () => {
    throw Error("A public display attempted to read or mutate viewer state");
  };
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
      Fragment: "Fragment",
    },
    StyleSheet: { create: (styles: object) => styles },
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale, text: (value: string) => value }),
    useWindowDimensions: () => ({ width: 320, fontScale }),
    useMemo: (work: () => unknown) => work(),
    useApp:
      name !== "ProgressPlayerCard"
        ? denied
        : () => {
            const data = initialData();
            return {
              data: {
                ...data,
                profile: { ...data.profile, startingOverall: 20, position: "Midfielder" },
                onboardingAnswers: {
                  ...data.onboardingAnswers,
                  name: "Synthetic player",
                },
              },
              catalog: [],
            };
          },
    useSocial:
      name !== "ProgressPlayerCard"
        ? denied
        : () => ({ connection: { user: null }, avatarPublicationError: false }),
    useProfilePhoto:
      name !== "ProgressPlayerCard"
        ? denied
        : () => ({ ready: true, busy: false, photo: null }),
    useIsFocused: () => true,
    useTrainingStreak: () => ({ current: 1 }),
    useEffect: () => {},
    useState: (initial: unknown) => [initial, () => {}],
    playerAvatarStore: {
      useStore: () => ({ data: initialAvatarIdentity(), ready: true, resetting: false }),
    },
    playerCardRatings,
    playerDisplayName,
    skillProfile,
    deriveProgression,
    profileSkills,
    positions,
    positionLabel,
    socialCopy,
    leagueTierName,
    leagueTierForId,
    trackCopy,
    trackTitle,
    publicEarnedTracks,
    playerCardCoverageLabel,
    playerCardOverallLabel,
    playerCardStartingLabel,
    playerCardStatus,
    skillNames,
    skillShortNames,
    progressTemplate,
    systemFontFamily: "System",
    styles: {},
    overviewStyles: {},
    trophyStyles: {},
    TrophyCase: "TrophyCase",
    View: "View",
    Text: "Text",
    Svg: "Svg",
    Path: "Path",
    UserRound: "UserRound",
    SocialAvatar: "SocialAvatar",
    PlayerCardFrame: "PlayerCardFrame",
    PlayerAvatar: "PlayerAvatar",
    Pressable: "Pressable",
    Pencil: "Pencil",
    Platform: { OS: "web" },
    AchievementIcon: "AchievementIcon",
    LeagueEmblem: "LeagueEmblem",
    Flame: "Flame",
    Medal: "Medal",
    Shield: "Shield",
    Zap: "Zap",
    ...overrides,
  };
  return new Function(...Object.keys(scope), `${script}; return ${name};`)(
    ...Object.values(scope),
  )(props);
}

test("public trophies contain explicit unlocked canonical levels only, including past positions", () => {
  assert.equal(publicEarnedTracks(null), null);
  assert.deepEqual(publicEarnedTracks([]), []);
  const earned = publicEarnedTracks([
    { trackId: "showing-up", level: 1 },
    { trackId: "showing-up", level: 2 },
    { trackId: "role-first-touch", level: 1 },
    { trackId: "explorer", level: 0 },
    { trackId: "drill-finisher", level: 99 },
    { trackId: "unknown-private-track", level: 1 },
  ])!;
  assert.deepEqual(
    earned.map((item) => [item.definition.id, item.level]),
    [
      ["showing-up", 2],
      ["role-first-touch", 1],
    ],
  );
});

test("unknown public progress stays unknown; confirmed empty and zero are preserved", () => {
  const unknown = render("PublicPlayerProgress", { progress: null });
  assert.equal(texts(unknown).filter((value) => value === "—").length, 4);
  assert.ok(!texts(unknown).includes("Shared achievements are unavailable."));
  const progress: SharedPlayerProgress = {
    totalXp: 0,
    currentStreak: 0,
    currentLeagueTier: null,
    topThreeFinishes: 0,
    playerCard: null,
    earnedAchievements: [],
  };
  const empty = render("PublicPlayerProgress", { progress });
  assert.equal(texts(empty).filter((value) => value === "—").length, 1);
  assert.ok(texts(empty).includes("0 days"));
  assert.ok(texts(empty).includes("0 XP"));
  assert.ok(!texts(empty).includes("No shared achievements yet."));
  assert.equal(find(empty, (element) => element.type === "AchievementIcon").length, 0);
});

test("overview follows the reference order with localized inline units and descriptive accessible labels", () => {
  const progress = {
    ...createLeaguePreview().profiles["preview-player-1"],
    totalXp: 418,
    currentStreak: 1,
    topThreeFinishes: 2,
  };
  for (const locale of ["en", "es"] as const) {
    const view = render("PublicPlayerProgress", { progress }, locale);
    assert.deepEqual(
      find(view, (element) => Boolean(element.props.accessibilityLabel))
        .slice(0, 4)
        .map((element) => element.props.accessibilityLabel),
      [
        `${socialCopy("currentStreak", locale)}, 1 ${locale === "es" ? "día" : "day"}`,
        `${socialCopy("topThreeFinishes", locale)}, 2`,
        `${socialCopy("league", locale)}, ${leagueTierName(leagueTierForId(progress.currentLeagueTier!)!, locale)}`,
        `${socialCopy("totalXP", locale)}, 418 XP`,
      ],
    );
    assert.ok(texts(view).includes(socialCopy("overview", locale)));
    assert.ok(!texts(view).includes(socialCopy("currentStreak", locale)));
    assert.ok(!texts(view).includes(socialCopy("topThreeFinishes", locale)));
    const plural = render(
      "PublicPlayerProgress",
      {
        progress: { ...progress, currentStreak: 2 },
      },
      locale,
    );
    assert.ok(texts(plural).includes(locale === "es" ? "2 días" : "2 days"));
  }
});

test("own overview keeps the same four values and their existing destinations", () => {
  const destinations: string[] = [];
  const view = render(
    "ProfileSocial",
    {
      navigation: { navigate: (destination: string) => destinations.push(destination) },
    },
    "en",
    1,
    {
      useApp: () => ({ savedData: initialData(), catalog: [] }),
      useSocial: () => ({
        connection: { user: null },
        own: null,
        league: { tier: 1, podiumCount: 0 },
      }),
    },
  );
  const metrics = find(view, (element) => element.type === "Pressable").slice(2);
  assert.deepEqual(
    metrics.map((element) => element.props.accessibilityLabel),
    ["Current streak, 1 day", "Top 3 finishes, 0", "League, Bronze", "Total XP, 0 XP"],
  );
  for (const metric of metrics) metric.props.onPress();
  assert.deepEqual(destinations, [
    "TrainingStreak",
    "League",
    "League",
    "PracticeMilestones",
  ]);
});

test("target overview and earned artwork render without viewer data or locked progress", () => {
  const progress = createLeaguePreview().profiles["preview-player-1"];
  const view = render("PublicPlayerProgress", { progress }, "es", 1.5);
  assert.ok(texts(view).includes("Resumen"));
  assert.ok(texts(view).includes("Vitrina de trofeos"));
  assert.equal(
    find(view, (element) => element.type === "AchievementIcon").length,
    progress.earnedAchievements!.length,
  );
  assert.ok(
    find(view, (element) => element.type === "AchievementIcon").every(
      (element) => element.props.item.level > 0,
    ),
  );
  assert.equal(find(view, (element) => element.type === "Pressable").length, 0);
  assert.ok(
    !texts(view).some((value) => /Next:|Locked|Siguiente:|Bloqueado/.test(String(value))),
  );
});

test("a missing target card never borrows starting 50s or viewer ratings", () => {
  const unknown = render("PublicPlayerIdentity", {
    name: "Other player",
    handle: "other",
    card: null,
    totalXp: null,
  });
  assert.equal(texts(unknown).filter((value) => value === "—").length, 7);
  assert.ok(!texts(unknown).includes(50));
  assert.equal(find(unknown, (element) => element.type === "Pressable").length, 0);
  assert.ok(texts(unknown).includes("Ratings not shared"));
});

test("own card keeps avatar editing while all six ratings are read-only and omit test copy", () => {
  const card = render("ProgressPlayerCard", {});
  assert.equal(find(card, (element) => element.type === "PlayerAvatar").length, 0);
  assert.equal(find(card, (element) => element.type === "SocialAvatar").length, 1);
  assert.equal(
    find(card, (element) => element.type === "SocialAvatar")[0].props.avatarSeed,
    undefined,
  );
  const buttons = find(card, (element) => element.type === "Pressable");
  assert.equal(buttons.length, 1);
  assert.equal(buttons[0].props.accessibilityLabel, "Edit avatar");
  assert.equal(texts(card).filter((value) => value === 20).length, 7);
  const labels = find(card, () => true).map(
    (element) => element.props.accessibilityLabel ?? "",
  );
  assert.ok(
    ![...texts(card), ...labels].some((value) =>
      /test|retest|history|evaluad|prueba/i.test(String(value)),
    ),
  );
});

test("an unchosen player becomes an explicit avatar only after editor Save and immediately matches League", async () => {
  const values = new Map<string, string>();
  const store = createLocalStoreCore(
    {
      key: "synthetic-avatar",
      initial: initialAvatarIdentity,
      restore: restoreAvatarIdentity,
    },
    {
      getItem: async (key) => values.get(key) ?? null,
      setItem: async (key, value) => {
        values.set(key, value);
      },
      removeItem: async (key) => {
        values.delete(key);
      },
    },
  );
  await store.load();
  const overrides = {
    playerAvatarStore: {
      ...store,
      useStore: () => ({
        ...store.getSnapshot(),
        update: store.update,
        retry: store.retry,
      }),
    },
    useSocial: () => ({
      connection: { user: { id: "synthetic-owner-a", verified: true } },
      avatarPublicationError: false,
    }),
    haptic: () => {},
  };
  const before = render("ProgressPlayerCard", {}, "en", 1, overrides);
  assert.equal(find(before, (element) => element.type === "PlayerAvatar").length, 0);
  assert.equal(
    leagueSelfAvatarSeed(
      undefined,
      "synthetic-owner-a",
      "synthetic-owner-a",
      store.getSnapshot(),
    ),
    undefined,
  );
  const openEditor = render("ProgressPlayerCard", {}, "en", 1, {
    ...overrides,
    useState: (initial: unknown) => [initial === false ? true : initial, () => {}],
    AvatarEditorSheet: "AvatarEditorSheet",
  });
  assert.equal(
    store.get().chosen,
    false,
    "opening the editor does not select its default draft",
  );
  const editor = find(openEditor, (element) => element.type === "AvatarEditorSheet")[0];
  editor.props.onClose();
  assert.equal(store.get().chosen, false, "Cancel leaves the player unchosen");
  const preset = { skin: 5, hair: 4, jersey: 3 };
  assert.equal(await editor.props.onSave(preset), true);
  assert.equal(store.get().owner, "synthetic-owner-a");
  const after = render("ProgressPlayerCard", {}, "en", 1, overrides);
  assert.deepEqual(
    find(after, (element) => element.type === "PlayerAvatar")[0].props.preset,
    preset,
  );
  assert.equal(
    leagueSelfAvatarSeed(
      undefined,
      "synthetic-owner-a",
      "synthetic-owner-a",
      store.getSnapshot(),
    ),
    "ba1:5:4:3",
    "League reflects Save before any public fetch or avatar upload",
  );
});

test("an unavailable local photo falls back to a question mark rather than an automatic character", () => {
  const card = render("ProgressPlayerCard", {}, "en", 1, {
    playerAvatarStore: {
      useStore: () => ({
        data: {
          ...initialAvatarIdentity(),
          chosen: true,
          mode: "photo",
          owner: "synthetic-owner-a",
        },
        ready: true,
        resetting: false,
      }),
    },
  });
  assert.equal(find(card, (element) => element.type === "PlayerAvatar").length, 0);
  assert.equal(find(card, (element) => element.type === "SocialAvatar").length, 1);
});

test("public card passes only its explicit target avatar and never exposes assessment actions", () => {
  const card = {
    overall: 50,
    tested: 6,
    starting: false,
    skills: profileSkills.map((skill) => ({ id: skill.id, rating: 50, starting: false })),
  };
  const view = render("PublicPlayerIdentity", {
    name: "Target",
    handle: "target",
    avatarSeed: "ba1:5:4:3",
    card,
    totalXp: 0,
  });
  assert.equal(
    find(view, (element) => element.type === "SocialAvatar")[0].props.avatarSeed,
    "ba1:5:4:3",
  );
  assert.equal(find(view, (element) => element.type === "Pressable").length, 0);
  const labels = find(view, () => true).map(
    (element) => element.props.accessibilityLabel ?? "",
  );
  assert.ok(
    ![...texts(view), ...labels].some((value) =>
      /test|retest|evaluad|prueba/i.test(String(value)),
    ),
  );
});

test("published target starting ratings retain their provenance without edit/test actions", () => {
  const card = {
    overall: 50,
    tested: 0,
    starting: true,
    skills: profileSkills.map((skill) => ({ id: skill.id, rating: 50, starting: true })),
  };
  const view = render(
    "PublicPlayerIdentity",
    { name: "Other player", handle: "other", position: "Midfielder", card, totalXp: 400 },
    "es",
    1.5,
  );
  assert.equal(texts(view).filter((value) => value === 50).length, 7);
  assert.equal(
    find(view, (element) =>
      /puntuación inicial/.test(element.props.accessibilityLabel ?? ""),
    ).length,
    6,
  );
  assert.equal(find(view, (element) => element.type === "Pressable").length, 0);
  assert.ok(texts(view).some((value) => String(value).includes("Centrocampista")));
});

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function publicProfile() {
  const script = ts.transpileModule(
    declaration("src/screens/PublicPlayerProfile.tsx", "PublicPlayerProfile"),
    { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  let target = "target-1",
    viewer = "viewer-1",
    cursor = 0,
    dirty = true;
  const hooks: any[] = [];
  let effects: (() => void)[] = [];
  const playerRequests: ReturnType<typeof deferred<any>>[] = [],
    progressRequests: ReturnType<typeof deferred<SharedPlayerProgress | null>>[] = [];
  const denied = () => {
    throw Error("Unexpected mutation or private data access");
  };
  const navigation = { setOptions: () => {}, navigate: denied, push: denied };
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
      Fragment: "Fragment",
    },
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale: "en" }),
    useWindowDimensions: () => ({ width: 320, fontScale: 1 }),
    socialCopy,
    useSocial: () => ({
      connection: {
        configured: true,
        eligible: true,
        user: { id: viewer, verified: true },
      },
      refresh: denied,
      network: {
        getPlayer: () => {
          const request = deferred<any>();
          playerRequests.push(request);
          return request.promise;
        },
        getPlayerProgress: () => {
          const request = deferred<SharedPlayerProgress | null>();
          progressRequests.push(request);
          return request.promise;
        },
      },
    }),
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = initial;
      return [
        hooks[index],
        (change: any) => {
          hooks[index] = typeof change === "function" ? change(hooks[index]) : change;
          dirty = true;
        },
      ];
    },
    useEffect: (effect: () => (() => void) | void, deps: unknown[]) => {
      const index = cursor++;
      const previous = hooks[index];
      if (
        previous &&
        deps.length === previous.deps.length &&
        deps.every((value, index) => Object.is(value, previous.deps[index]))
      )
        return;
      hooks[index] = { deps };
      effects.push(() => {
        previous?.cleanup?.();
        hooks[index].cleanup = effect();
      });
    },
    achievementActionToken: denied,
    recordAchievementAction: denied,
    Page: "Page",
    Button: "Button",
    Text: "Text",
    View: "View",
    Pressable: "Pressable",
    ActivityIndicator: "ActivityIndicator",
    PublicPlayerIdentity: "PublicPlayerIdentity",
    PublicPlayerProgress: "PublicPlayerProgress",
    ProfileFollowButton: "ProfileFollowButton",
    overviewStyles: {},
  };
  const render = new Function(
    ...Object.keys(scope),
    `${script}; return PublicPlayerProfile;`,
  )(...Object.values(scope));
  let tree: any;
  return {
    playerRequests,
    progressRequests,
    get tree() {
      return tree;
    },
    set target(value: string) {
      target = value;
      dirty = true;
    },
    set viewer(value: string) {
      viewer = value;
      dirty = true;
    },
    async settle() {
      for (let turn = 0; turn < 12; turn++) {
        if (dirty) {
          dirty = false;
          cursor = 0;
          effects = [];
          tree = render({ route: { params: { id: target } }, navigation });
          for (const effect of effects) effect();
        }
        await Promise.resolve();
      }
    },
  };
}

test("a slow or failed progress endpoint preserves the target identity and Follow controls; retry is independent", async () => {
  const app = publicProfile();
  const player = {
    ...createLeaguePreview().league.items[0].player,
    id: "target-1",
    listed: true,
  };
  await app.settle();
  app.playerRequests[0].resolve(player);
  await app.settle();
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerIdentity")[0].props.name,
    player.name,
  );
  assert.equal(find(app.tree, (element) => element.props.label === "Follow").length, 1);
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerIdentity")[0].props.loading,
    true,
  );
  app.progressRequests[0].reject(new Error("RPC unavailable"));
  await app.settle();
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerProgress")[0].props
      .progress,
    null,
  );
  assert.ok(texts(app.tree).includes("Shared progress couldn't be loaded."));
  find(app.tree, (element) => element.props.label === "Try again")[0].props.onPress();
  await app.settle();
  assert.equal(
    app.playerRequests.length,
    1,
    "progress retry never clears or refetches identity",
  );
  assert.equal(app.progressRequests.length, 2);
  assert.equal(find(app.tree, (element) => element.props.label === "Follow").length, 1);
});

test("stale target and viewer responses cannot populate another profile", async () => {
  const app = publicProfile();
  const fixture = createLeaguePreview();
  await app.settle();
  app.target = "target-2";
  app.viewer = "viewer-2";
  await app.settle();
  app.playerRequests[0].resolve({ ...fixture.league.items[0].player, id: "target-1" });
  app.progressRequests[0].resolve(fixture.profiles["preview-player-1"]);
  await app.settle();
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerIdentity").length,
    0,
  );
  app.playerRequests[1].resolve({
    ...fixture.league.items[1].player,
    id: "target-2",
    listed: true,
  });
  app.progressRequests[1].resolve(fixture.profiles["preview-player-2"]);
  await app.settle();
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerIdentity")[0].props.handle,
    "preview_2",
  );
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerProgress")[0].props
      .progress,
    fixture.profiles["preview-player-2"],
  );
});

test("a hidden player never renders a separately returned public summary", async () => {
  const app = publicProfile();
  await app.settle();
  app.playerRequests[0].resolve(null);
  app.progressRequests[0].resolve(createLeaguePreview().profiles["preview-player-1"]);
  await app.settle();
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerIdentity").length,
    0,
  );
  assert.equal(
    find(app.tree, (element) => element.type === "PublicPlayerProgress").length,
    0,
  );
});
