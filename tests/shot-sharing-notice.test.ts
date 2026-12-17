import assert from "node:assert/strict";
import test from "node:test";
import { shotReviewProvider } from "../src/domain/shotDisclosure";
import { analysisCoachFormat, analysisCoachText } from "../src/i18n/analysisCoachCopy";
import { nativeHookHarness } from "./helpers/nativeHookHarness";

function notice(locale: "en" | "es", hosted: boolean, accountRequired = false) {
  const view = nativeHookHarness(
    "src/components/ShotSharingNotice.tsx",
    "ShotSharingNotice",
    {
      "react-native": {
        Modal: "Modal",
        ScrollView: "ScrollView",
        Text: "Text",
        View: "View",
        StyleSheet: { create: (value: unknown) => value },
      },
      "../domain/shotDisclosure": { shotReviewProvider },
      "../i18n/LocaleProvider": { useLocale: () => ({ locale }) },
      "../i18n/analysisCoachCopy": { analysisCoachFormat, analysisCoachText },
      "../theme/ThemeProvider": { useTheme: () => ({ C: { bg: "#fff" }, s: {} }) },
      "./ui": { Button: "Button" },
    },
  );
  let approved = 0;
  view.render({
    visible: true,
    service: {
      base: "https://analysis.example/account",
      hosted,
      accountRequired,
      shotReviewAvailable: true,
      shotReviewProvider: "openai",
    },
    disabled: false,
    onApprove: () => approved++,
    onCancel() {},
  });
  return {
    ...view,
    approved: () => approved,
    text: () =>
      view
        .nodes()
        .map((node) => node.props.children)
        .filter((child) => typeof child === "string")
        .join("\n"),
  };
}

test("account upload disclosure describes verified account linkage before approval in both languages", () => {
  for (const locale of ["en", "es"] as const) {
    const view = notice(locale, true, true);
    assert.match(
      view.text(),
      locale === "en" ? /verified player account/ : /cuenta de jugador verificada/,
    );
    assert.match(
      view.text(),
      locale === "en" ? /daily usage limits/ : /límites de uso diario/,
    );
    assert.doesNotMatch(view.text(), /Firebase|anónimo|anonymous/);
    assert.match(view.text(), /OpenAI/);
    assert.equal(view.approved(), 0);
    view
      .nodes()
      .find((node) => node.type === "Button")!
      .props.onPress();
    assert.equal(view.approved(), 1);
    view.unmount();
  }
});

test("legacy hosted upload keeps its separate Firebase authorization disclosure", () => {
  const view = notice("en", true);
  assert.match(view.text(), /Firebase uses an anonymous ID/);
  assert.doesNotMatch(view.text(), /verified player account/);
  view.unmount();
});

test("connected computer upload does not describe hosted authentication", () => {
  const view = notice("en", false);
  assert.match(view.text(), /connected analysis computer/);
  assert.doesNotMatch(view.text(), /Firebase|verified player account/);
  view.unmount();
});
