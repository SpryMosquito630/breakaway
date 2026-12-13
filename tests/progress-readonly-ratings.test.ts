import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import { initialData, type AppData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import {
  experienceStartingRatings,
  playerCardRatings,
} from "../src/domain/playerCardRatings";
import { skillProfile } from "../src/domain/skillProfile";
import { renderProgressReport } from "../src/i18n/renderProgressReport";
import { progressReport } from "../src/domain/progressReport";
import { skillNames } from "../src/i18n/progressCopy";

type Element = { type: any; props: any };
function progressHarness(data: AppData, locale: "en" | "es" = "en") {
  const jsx = (type: any, props: any) => ({ type, props });
  const host = (name: string) => (props: any) => jsx(name, props);
  const native = {
    View: "View",
    Text: "Text",
    Pressable: "Pressable",
    ActivityIndicator: "Spinner",
    KeyboardAvoidingView: "KeyboardAvoidingView",
    Platform: { OS: "web" },
    StyleSheet: { create: (styles: any) => styles, hairlineWidth: 1 },
    useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
  };
  const mocks: Record<string, any> = {
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    react: {
      useState: (value: any) => [value, () => {}],
      useEffect() {},
      useMemo: (fn: any) => fn(),
      useRef: (value: any) => ({ current: value }),
    },
    "react-native": native,
    "react-native-svg": { default: "Svg", Path: "Path" },
    "expo-image": { Image: "Image" },
    "lucide-react-native": { Pencil: "Pencil" },
    "@react-navigation/native": { useIsFocused: () => true },
    "../state/AppState": { useApp: () => ({ data, catalog: drills }) },
    "../theme/ThemeProvider": { useTheme: () => ({ C: {}, s: {} }) },
    "../i18n/LocaleProvider": {
      useLocale: () => ({ locale, text: (text: string) => text }),
    },
    "../avatar/store": {
      playerAvatarStore: {
        useStore: () => ({
          ready: true,
          data: { mode: "avatar", chosen: true, preset: {} },
        }),
      },
    },
    "../social/SocialProvider": { useSocial: () => ({ connection: { user: null } }) },
    "../profilePhoto/store": {
      profilePhotoStore: {},
      useProfilePhoto: () => ({ ready: true, photo: null }),
    },
    "../theme/typography": { systemFontFamily: "system-ui" },
    "../utils/haptics": { haptic() {} },
    "../utils/alerts": { AppAlert: {} },
    "./PlayerCardFrame": { PlayerCardFrame: host("PlayerCardFrame") },
    "./PlayerAvatar": { PlayerAvatar: host("PlayerAvatar") },
    "./SocialAvatar": { SocialAvatar: host("SocialAvatar") },
    "./AvatarEditorSheet": { AvatarEditorSheet: () => null },
    "../components/ProfileSocial": { ProfileSocial: host("ProfileSocial") },
    "./Progression": { ProgressionSummary: host("ProgressionSummary") },
    "../hooks/useBenchmarkClock": {},
    "../components/ui": {
      Page: host("Page"),
      Button: host("Button"),
      Link: host("Link"),
      Field: host("Field"),
      Title: host("Title"),
    },
  };
  function load(file: string) {
    const filename = path.resolve(file);
    const module = { exports: {} as any };
    const code = ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText;
    new Function("require", "module", "exports", code)(
      (id: string) => mocks[id] ?? createRequire(filename)(id),
      module,
      module.exports,
    );
    return module.exports;
  }
  mocks["../components/ProgressPlayerCard"] = load(
    "src/components/ProgressPlayerCard.tsx",
  );
  const { Progress } = load("src/screens/Progress.tsx");
  const { ProgressSkillProfile } = load("src/components/ProgressSkillProfile.tsx");
  function expand(node: any): any {
    if (Array.isArray(node)) return node.map(expand);
    if (!node || typeof node !== "object" || !node.props) return node;
    if (typeof node.type === "function") return expand(node.type(node.props));
    return { ...node, props: { ...node.props, children: expand(node.props.children) } };
  }
  return {
    render: () =>
      expand(
        Progress({
          navigation: {
            navigate() {
              throw new Error("No navigation during render");
            },
          },
        }),
      ),
    profile: () => expand(ProgressSkillProfile()),
  };
}
function nodes(node: any): Element[] {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return !node || typeof node !== "object" || !node.props
    ? []
    : [node, ...nodes(node.props.children)];
}
function flatStyle(style: any): Record<string, any> {
  return Array.isArray(style) ? Object.assign({}, ...style.map(flatStyle)) : style || {};
}
function assertVisibleRating(stat: Element, rating: number) {
  const children = nodes(stat);
  assert.ok(
    children.some((node) => node.type === "Text" && node.props.children === rating),
    `The ${rating} rating must be visible text`,
  );
  const fill = children.find((node) => {
    const style = flatStyle(node.props.style);
    return style.height === "100%" && style.width === `${rating}%`;
  });
  assert.ok(fill, `The rating bar must have ${rating}% width`);
  const style = flatStyle(fill.props.style);
  assert.equal(style.backgroundColor, "#58D544");
  assert.notEqual(style.borderStyle, "dashed");
}
for (const locale of ["en", "es"] as const) {
  for (const { rating } of experienceStartingRatings) {
    test(`Progress renders six visible, filled ${rating} setup ratings (${locale})`, () => {
      const data = initialData();
      data.profile.startingOverall = rating;
      const before = JSON.stringify(data);
      const rendered = nodes(progressHarness(data, locale).render());
      const output = JSON.stringify(rendered);
      const names = skillProfile(false, []).skills.map((skill) =>
        locale === "es" ? skillNames[skill.id] : skill.name,
      );
      const statLabels = rendered.filter((node) =>
        names.some((name) => node.props.accessibilityLabel?.startsWith(`${name},`)),
      );
      assert.equal(statLabels.length, 6);
      assert.ok(
        statLabels.every(
          (node) =>
            node.type === "View" &&
            !node.props.onPress &&
            node.props.accessibilityLabel.includes(String(rating)),
        ),
      );
      statLabels.forEach((stat) => assertVisibleRating(stat, rating));
      assert.match(
        output,
        new RegExp(
          `${locale === "es" ? "Puntuación general" : "Overall rating"} ${rating}`,
        ),
      );
      assert.doesNotMatch(
        output,
        /Take test|Retest|tested|Take skill test|View test|evaluadas|Hacer prueba|Repetir prueba|onAssess/,
      );
      assert.equal(JSON.stringify(data), before);
    });
  }
}
test("read-only Progress retains legacy earned ratings and creates no assessment records", () => {
  const data = initialData();
  data.profile.startingOverall = 30;
  data.assessments = [
    {
      id: "saved",
      date: "2026-11-03T09:00:00Z",
      skill: "passing",
      protocolVersion: 1,
      value: 0,
    },
  ];
  const before = JSON.stringify(data);
  const expected = playerCardRatings(skillProfile(false, data.assessments), 30);
  const rendered = nodes(progressHarness(data).render());
  assert.ok(
    rendered.some(
      (node) =>
        node.props.accessibilityLabel ===
        `Overall rating ${expected.overall}, includes starting ratings`,
    ),
  );
  const passing = rendered.find(
    (node) => node.props.accessibilityLabel === "Passing, Rating 0",
  );
  assert.ok(passing);
  assertVisibleRating(passing, 0);
  assert.equal(JSON.stringify(data), before);
  const compact = nodes(progressHarness(data).profile());
  assert.equal(
    compact.filter((node) => node.type === "Pressable" || node.props.onPress).length,
    0,
  );
  assert.equal(compact.filter((node) => node.type === "Text").length, 14);
});
test("the app registers no retired stat-test routes and Settings provides no test entry points", () => {
  const app = readFileSync("App.tsx", "utf8");
  assert.doesNotMatch(app, /name="(?:Assessment|Benchmark|SkillProfile|TouchProgress)"/);
  for (const file of [
    "src/screens/Settings.tsx",
    "src/screens/Progress.tsx",
    "src/screens/ProgressReport.tsx",
    "src/screens/CoachAI.tsx",
    "src/screens/PoseReview.tsx",
  ])
    assert.doesNotMatch(
      readFileSync(file, "utf8"),
      /navigate\("(?:Assessment|Benchmark|SkillProfile|TouchProgress)"/,
    );
});

test("current practice exports omit retired test UI while legacy report data remains available", () => {
  const data = initialData();
  data.assessments = [
    {
      id: "saved",
      date: "2026-11-03T09:00:00Z",
      skill: "passing",
      protocolVersion: 1,
      value: 20,
    },
  ];
  const report = progressReport(data, "all");
  assert.equal(report.skills.find((skill) => skill.id === "passing")?.latest?.score, 100);
  for (const locale of ["en", "es"] as const) {
    const html = renderProgressReport(report, locale, false);
    assert.doesNotMatch(
      html,
      /Self-recorded tests|Pruebas registradas|Not tested|Sin evaluar|20-pass|20 pases|<th>Test<\/th>/,
    );
    assert.match(html, locale === "es" ? /Historial de práctica/ : /Practice history/);
    assert.match(
      renderProgressReport(report, locale),
      locale === "es" ? /Pruebas registradas/ : /Self-recorded tests/,
    );
  }
});
