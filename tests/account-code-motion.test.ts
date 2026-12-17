import assert from "node:assert/strict";
import test from "node:test";
import { accountEntryCopy } from "../src/i18n/accountEntry";
import { socialCopy } from "../src/i18n/social";
import { getPalette } from "../src/theme/palette";
import * as emailCode from "../src/domain/emailCode";
import { nativeHookHarness } from "./helpers/nativeHookHarness";

function fixture(initialError?: string) {
  let reduced = false;
  let appState: ((value: string) => void) | undefined;
  const sequences: any[] = [];
  class Value {
    constructor(public value: number) {}
    setValue(next: number) {
      this.value = next;
    }
    stopAnimation() {}
  }
  const h = nativeHookHarness("src/components/AccountCode.tsx", "AccountCode", {
    "react-native": {
      View: "View",
      Text: "Text",
      TextInput: "TextInput",
      Pressable: "Pressable",
      ActivityIndicator: "ActivityIndicator",
      Platform: { OS: "ios" },
      StyleSheet: { create: (styles: unknown) => styles },
      Easing: { bezier: (...points: number[]) => points },
      AppState: {
        addEventListener: (_event: string, listener: (value: string) => void) => {
          appState = listener;
          return {
            remove: () => {
              appState = undefined;
            },
          };
        },
      },
      Animated: {
        Value,
        View: "Animated.View",
        timing: (value: Value, config: any) => ({ value, config }),
        sequence: (steps: any[]) => {
          const motion = {
            steps,
            starts: 0,
            stops: 0,
            start() {
              this.starts++;
              steps[0].value.setValue(12);
            },
            stop() {
              this.stops++;
            },
            finish() {
              steps.at(-1).value.setValue(steps.at(-1).config.toValue);
            },
          };
          sequences.push(motion);
          return motion;
        },
      },
    },
    "../domain/emailCode": emailCode,
    "../hooks/useReducedMotion": { useReducedMotion: () => reduced },
    "../i18n/accountEntry": { accountEntryCopy },
    "../i18n/social": { socialCopy },
    "../i18n/LocaleProvider": { useLocale: () => ({ locale: "en" }) },
    "../theme/ThemeProvider": { useTheme: () => ({ C: getPalette("dark") }) },
    "../theme/typography": { systemFontFamily: "System" },
    "../utils/haptics": { haptic() {} },
  });
  let props = {
    email: "player@example.test",
    code: "12345678",
    error: initialError,
    busy: false,
  };
  const render = (next = {}) => h.render((props = { ...props, ...next }));
  render();
  return {
    ...h,
    render,
    sequences,
    reduce(value: boolean) {
      reduced = value;
      render();
    },
    background() {
      appState?.("background");
    },
  };
}

test("OTP rejection shakes the entire field once per failure, including identical retries", () => {
  const f = fixture();
  assert.equal(f.sequences.length, 0);
  f.render({ busy: true });
  f.render({ busy: false });
  assert.equal(f.sequences.length, 0);
  f.render({ error: "Invalid or expired code" });
  assert.equal(f.sequences.length, 1);
  const motion = f.sequences[0];
  assert.deepEqual(
    Array.from(motion.steps, (step: any) => step.config.toValue),
    [12, -12, 8, -4, 0],
  );
  assert.equal(
    motion.steps.reduce((sum: number, step: any) => sum + step.config.duration, 0),
    400,
  );
  assert.ok(motion.steps.every((step: any) => step.config.useNativeDriver));
  const field = f.nodes().find((node) => node.type === "Animated.View")!;
  assert.ok(f.nodes(field).some((node) => node.type === "TextInput"));
  assert.equal(
    f.nodes(field).some((node) => node.props.accessibilityRole === "alert"),
    false,
  );
  motion.finish();
  assert.equal(motion.steps[0].value.value, 0);
  f.render();
  f.nodes()
    .find((node) => node.type === "TextInput")!
    .props.onFocus();
  f.render();
  assert.equal(f.sequences.length, 1);
  f.render({ error: undefined, busy: true });
  f.render({ error: "Invalid or expired code", busy: false });
  assert.equal(f.sequences.length, 2);
  f.unmount();
});

test("OTP motion resets on edit, resend, background, reduced motion and unmount", () => {
  for (const interruption of ["edit", "resend", "background", "reduce", "unmount"]) {
    const f = fixture();
    f.render({ error: "Invalid code" });
    const motion = f.sequences[0];
    if (interruption === "edit") f.render({ code: "12345679", error: undefined });
    if (interruption === "resend") f.render({ error: undefined, busy: true });
    if (interruption === "background") f.background();
    if (interruption === "reduce") f.reduce(true);
    if (interruption === "unmount") f.unmount();
    assert.ok(motion.stops > 0, interruption);
    assert.equal(motion.steps[0].value.value, 0, interruption);
    assert.equal(f.sequences.length, 1, interruption);
    if (interruption !== "unmount") f.unmount();
  }
});

test("initial errors and reduced motion never shake or replay on preference change", () => {
  const initial = fixture("Invalid code");
  assert.equal(initial.sequences.length, 0);
  initial.unmount();
  const f = fixture();
  f.reduce(true);
  f.render({ error: "Invalid code" });
  assert.equal(f.sequences.length, 0);
  f.reduce(false);
  assert.equal(f.sequences.length, 0);
  f.render({ error: undefined });
  f.render({ error: "Invalid code" });
  assert.equal(f.sequences.length, 1);
  f.unmount();
});
