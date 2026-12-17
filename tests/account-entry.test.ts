import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { accountEntryCopy } from "../src/i18n/accountEntry";
import { socialCopy, socialIssueKey } from "../src/i18n/social";
import { getPalette } from "../src/theme/palette";
import {
  emailCodeLength,
  maskedCodeEmail,
  sanitizeEmailCode,
} from "../src/domain/emailCode";
import { adjacentFlowStepIndex, flowSteps } from "../src/domain/onboardingFlow";

type Element = { type: string; props: Record<string, any> };
function nodes(value: unknown): Element[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Element;
  return [node, ...nodes(node.props.children)];
}
function deferred() {
  let resolve!: (value?: unknown) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}
function fixture(surface: "shared" | "onboarding" = "shared") {
  const slots: any[] = [];
  let cursor = 0,
    dirty = false;
  let effects: Array<() => void> = [];
  let prevent: { enabled: boolean; callback: () => void };
  const same = (a?: unknown[], b?: unknown[]) =>
    !!a && !!b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  function effect(fn: () => void | (() => void), deps?: unknown[]) {
    const index = cursor++;
    if (same(slots[index]?.deps, deps)) return;
    const previous = slots[index];
    effects.push(() => {
      previous?.cleanup?.();
      slots[index] = { deps, cleanup: fn() };
    });
  }
  const hooks = {
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in slots))
        slots[index] = typeof initial === "function" ? initial() : initial;
      return [
        slots[index],
        (value: any) => {
          const next = typeof value === "function" ? value(slots[index]) : value;
          if (!Object.is(next, slots[index])) {
            slots[index] = next;
            dirty = true;
          }
        },
      ];
    },
    useRef(value: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: value };
      return slots[index];
    },
    useCallback(fn: unknown, deps: unknown[]) {
      const index = cursor++;
      if (!same(slots[index]?.deps, deps)) slots[index] = { deps, value: fn };
      return slots[index].value;
    },
    useImperativeHandle(
      ref: { current: unknown },
      create: () => unknown,
      deps: unknown[],
    ) {
      effect(() => {
        ref.current = create();
        return () => {
          ref.current = null;
        };
      }, deps);
    },
    useEffect: effect,
    useLayoutEffect: effect,
  };
  const connection = {
    user: null as null | { id: string; email: string; verified: boolean },
    eligible: true,
    configured: true,
    error: "",
    refresh: async () => {},
  };
  const requests: ReturnType<typeof deferred>[] = [],
    verifications: ReturnType<typeof deferred>[] = [];
  const passwordRequests: {
    email: string;
    password: string;
    flight: ReturnType<typeof deferred>;
  }[] = [];
  const providerRequests: {
    provider: "google" | "apple";
    runtime: object;
    flight: ReturnType<typeof deferred>;
  }[] = [];
  let providerCancellations = 0;
  let passwordActive = false;
  let passwordCancellations = 0;
  let cancellations = 0;
  let cancelStatus: "cancelled" | "accepted" | "idle" = "cancelled";
  const network = {
    requestEmailCode: (_email: string) => {
      const flight = deferred();
      requests.push(flight);
      return flight.promise;
    },
    verifyEmailCode: (_email: string, _code: string) => {
      const flight = deferred();
      verifications.push(flight);
      return flight.promise;
    },
    cancelEmailCode: () => {
      cancellations++;
      return cancelStatus;
    },
    signIn: (email: string, password: string) => {
      const flight = deferred();
      passwordActive = true;
      passwordRequests.push({ email, password, flight });
      return flight.promise;
    },
    cancelPasswordSignIn: () => {
      if (!passwordActive) return "idle";
      if (cancelStatus === "accepted") return "accepted";
      passwordActive = false;
      passwordCancellations++;
      return "cancelled";
    },
    resetPassword: async () => {},
    signInWithOAuth: (provider: "google", runtime: object) => {
      const flight = deferred();
      providerRequests.push({ provider, runtime, flight });
      return flight.promise;
    },
    signInWithApple: (runtime: object) => {
      const flight = deferred();
      providerRequests.push({ provider: "apple", runtime, flight });
      return flight.promise;
    },
    cancelOAuth: () => {
      providerCancellations++;
      return "idle";
    },
  };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  const module = { exports: {} as Record<string, any> };
  const compiled = ts.transpileModule(
    readFileSync(
      surface === "shared"
        ? "src/screens/SocialAccount.tsx"
        : "src/components/OnboardingSignIn.tsx",
      "utf8",
    ),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
  ).outputText;
  runInNewContext(compiled, {
    module,
    exports: module.exports,
    Date,
    setInterval: () => 1,
    clearInterval: () => {},
    require(name: string) {
      if (name === "react") return hooks;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
      if (name === "react-native")
        return {
          KeyboardAvoidingView: "KeyboardAvoidingView",
          Pressable: "Pressable",
          StyleSheet: { create: (value: object) => value },
          Text: "Text",
          TextInput: "TextInput",
          View: "View",
          Platform: { OS: "ios" },
        };
      if (name === "@react-navigation/native")
        return {
          useFocusEffect: (callback: () => void) => effect(callback, [callback]),
          usePreventRemove: (enabled: boolean, callback: () => void) => {
            prevent = { enabled, callback };
          },
        };
      if (name.endsWith("components/ui"))
        return { Button: "Button", Link: "Link", Page: "Page" };
      if (name.endsWith("AccountEntry")) return { AccountEntry: "AccountEntry" };
      if (name.endsWith("AccountCode")) return { AccountCode: "AccountCode" };
      if (name.endsWith("AccountPassword")) return { AccountPassword: "AccountPassword" };
      if (name.endsWith("DeleteAccount")) return { DeleteAccount: "DeleteAccount" };
      if (name.endsWith("ThemeProvider"))
        return { useTheme: () => ({ s: {}, C: getPalette("dark") }) };
      if (name.endsWith("LocaleProvider")) return { useLocale: () => ({ locale: "en" }) };
      if (name.endsWith("accountEntry")) return { accountEntryCopy };
      if (name.endsWith("i18n/social")) return { socialCopy, socialIssueKey };
      if (name.endsWith("typography")) return { systemFontFamily: "System" };
      if (name.endsWith("useAppleAccountButton"))
        return {
          useAppleAccountButton: (busy: boolean, onPress: () => void) =>
            jsx("AppleButton", { busy, onPress }),
        };
      if (name.endsWith("nativeApple"))
        return { accountAppleRuntime: () => ({ type: "native-apple" }) };
      if (name.endsWith("oauth"))
        return { accountOAuthRuntime: () => ({ type: "browser-oauth" }) };
      if (name.endsWith("social/network")) return { socialConnection: network };
      if (name.endsWith("SocialProvider"))
        return {
          useSocial: () => ({
            connection,
            own: null,
            loading: false,
            network,
            refresh: () => {},
          }),
        };
      throw Error(`Unexpected dependency ${name}`);
    },
  });
  const navigation = { setOptions: () => {} };
  const accountSignIn = { current: null as null | { back: () => boolean } };
  const navigationEvents: number[] = [];
  let completions = 0;
  let onboardingBack: () => void;
  if (surface === "onboarding") {
    // Run the actual surrounding onboarding header handler, not a fixture-only router.
    const text = readFileSync("src/screens/Onboarding.tsx", "utf8");
    const source = ts.createSourceFile(
      "Onboarding.tsx",
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    let initializer: ts.Expression | undefined;
    const visit = (node: ts.Node) => {
      if (ts.isVariableDeclaration(node) && node.name.getText(source) === "goBack")
        initializer = node.initializer;
      ts.forEachChild(node, visit);
    };
    visit(source);
    assert.ok(initializer);
    const scope = {
      setFeedback() {},
      haptic() {},
      flowSteps,
      accountSignIn,
      currentIndex: { current: flowSteps.indexOf("account") },
      liveDraft: { current: { ageBand: "adult" } },
      replay: false,
      adjacentFlowStepIndex,
      goTo: (index: number) => navigationEvents.push(index),
    };
    const js = ts.transpileModule(`const handler = ${initializer.getText(source)};`, {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    onboardingBack = new Function(...Object.keys(scope), `${js}\nreturn handler;`)(
      ...Object.values(scope),
    );
  }
  let tree: Element;
  function render() {
    do {
      cursor = 0;
      dirty = false;
      effects = [];
      tree =
        surface === "shared"
          ? module.exports.SocialAccount({ navigation })
          : module.exports.OnboardingSignIn({
              ref: accountSignIn,
              verified: connection.user?.verified === true,
              onContinue: () => {
                completions++;
              },
            });
      effects.forEach((run) => run());
    } while (dirty);
    return tree;
  }
  const get = (type: string): any =>
    nodes(render()).find((node) => node.type === type)?.props;
  render();
  return {
    get,
    render,
    connection,
    requests,
    verifications,
    passwordRequests,
    providerRequests,
    providerCancellations: () => providerCancellations,
    passwordCancellations: () => passwordCancellations,
    navigationEvents,
    completions: () => completions,
    cancellations: () => cancellations,
    accept: () => {
      cancelStatus = "accepted";
    },
    back: () => {
      render();
      if (surface === "shared") {
        assert.equal(prevent.enabled, true);
        prevent.callback();
      } else onboardingBack();
      render();
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
    flush: async () => {
      await new Promise(setImmediate);
      render();
    },
  };
}

for (const surface of ["shared", "onboarding"] as const) {
  test(`${surface} entry offers Google and native Apple without an email and serializes provider attempts`, async () => {
    const f = fixture(surface);
    const entry = f.get("AccountEntry");
    assert.equal(entry.email, "");
    assert.equal(f.providerRequests.length, 0);
    entry.onProvider("google");
    entry.onProvider("apple");
    assert.equal(f.providerRequests.length, 1);
    assert.equal(f.providerRequests[0].provider, "google");
    assert.equal((f.providerRequests[0].runtime as any).type, "browser-oauth");
    assert.equal(f.get("AccountEntry").busy, true);
    f.providerRequests[0].flight.resolve();
    await f.flush();
    f.get("AccountEntry").appleButton.props.onPress();
    assert.equal(f.providerRequests[1].provider, "apple");
    assert.equal((f.providerRequests[1].runtime as any).type, "native-apple");
    f.providerRequests[1].flight.resolve();
    await f.flush();
    assert.equal(f.get("AccountEntry").busy, false);
    f.unmount();
    assert.equal(f.providerCancellations(), 1);
  });

  test(`${surface} provider failures explain installed-app requirements and allow email retry`, async () => {
    const f = fixture(surface);
    for (const [provider, code, expected] of [
      ["google", "oauth_requires_build", /need the installed Breakaway app/],
      ["apple", "apple_requires_installed_ios", /use the installed Breakaway iPhone app/],
      ["google", "oauth_provider_unavailable", /Google is not set up/],
      ["apple", "oauth_cancelled", /Sign-in cancelled/],
    ] as const) {
      f.get("AccountEntry").onProvider(provider);
      f.providerRequests
        .at(-1)!
        .flight.reject(Object.assign(new Error("private provider diagnostic"), { code }));
      await f.flush();
      assert.match(JSON.stringify(f.render()), expected);
      assert.equal(
        JSON.stringify(f.render()).includes("private provider diagnostic"),
        false,
      );
      assert.equal(f.get("AccountEntry").busy, false);
    }
    f.get("AccountEntry").onChangeEmail("synthetic@example.test");
    assert.equal(JSON.stringify(f.render()).includes("Sign-in cancelled"), false);
    f.get("AccountEntry").onContinue();
    assert.equal(f.requests.length, 1);
    f.requests[0].resolve();
    await f.flush();
    assert.ok(f.get("AccountCode"));
    f.unmount();
  });
}

test("email entry sends nothing on mount and serializes simultaneous Continue actions", async () => {
  const f = fixture();
  assert.equal(f.requests.length, 0);
  assert.ok(f.get("AccountEntry"));
  f.get("AccountEntry").onChangeEmail(" synthetic@example.test ");
  const first = f.get("AccountEntry");
  first.onContinue();
  first.onContinue();
  assert.equal(f.requests.length, 1);
  assert.equal(f.get("AccountEntry").busy, true);
  f.requests[0].resolve();
  await f.flush();
  const code = f.get("AccountCode");
  assert.equal(code.email, "synthetic@example.test");
  assert.equal(code.code, "");
  assert.ok(code.resendSeconds > 0);
  assert.equal(f.get("AccountEntry"), undefined);
  f.unmount();
});

test("shared header Back fences pending verification and clears code before returning to entry", async () => {
  const f = fixture();
  f.get("AccountEntry").onChangeEmail("synthetic@example.test");
  f.get("AccountEntry").onContinue();
  f.requests[0].resolve();
  await f.flush();
  f.get("AccountCode").onChangeCode("12345678");
  const code = f.get("AccountCode");
  code.onVerify();
  code.onVerify();
  assert.equal(f.verifications.length, 1);
  f.back();
  assert.equal(f.cancellations(), 1);
  assert.ok(f.get("AccountEntry"));
  f.verifications[0].reject(new Error("late private error"));
  await f.flush();
  assert.ok(f.get("AccountEntry"));
  assert.equal(JSON.stringify(f.render()).includes("late private error"), false);
  f.unmount();
});

test("native Back and unmount invalidate challenge; an owner switch rejects late request UI", async () => {
  const f = fixture();
  f.get("AccountEntry").onChangeEmail("synthetic@example.test");
  f.get("AccountEntry").onContinue();
  f.requests[0].resolve();
  await f.flush();
  f.get("AccountCode").onChangeCode("123456");
  f.back();
  assert.ok(f.get("AccountEntry"));
  assert.equal(f.cancellations(), 1);
  f.get("AccountEntry").onContinue();
  f.connection.user = {
    id: "different-owner",
    email: "another@example.test",
    verified: true,
  };
  f.render();
  f.requests[1].resolve();
  await f.flush();
  assert.equal(f.get("AccountCode"), undefined);
  f.unmount();
  assert.equal(f.cancellations(), 2);
});

test("shared header Back defers during accepted authentication commit", async () => {
  const f = fixture();
  f.get("AccountEntry").onChangeEmail("synthetic@example.test");
  f.get("AccountEntry").onContinue();
  f.requests[0].resolve();
  await f.flush();
  f.get("AccountCode").onChangeCode("01234567");
  f.get("AccountCode").onVerify();
  f.accept();
  f.back();
  assert.equal(f.get("AccountCode").code, "01234567");
  assert.equal(f.get("AccountCode").busy, true);
  f.back();
  assert.ok(f.get("AccountCode"));
  f.connection.user = {
    id: "synthetic-owner",
    email: "synthetic@example.test",
    verified: true,
  };
  f.verifications[0].resolve();
  await f.flush();
  assert.equal(f.get("AccountCode"), undefined);
  f.unmount();
});

test("email failure stays on entry with actionable copy and no delivery success", async () => {
  const f = fixture();
  f.get("AccountEntry").onChangeEmail("synthetic@example.test");
  f.get("AccountEntry").onContinue();
  f.requests[0].reject(
    Object.assign(new Error("provider diagnostic"), {
      code: "over_email_send_rate_limit",
    }),
  );
  await f.flush();
  assert.ok(f.get("AccountEntry"));
  assert.equal(f.get("AccountEntry").busy, false);
  const rendered = JSON.stringify(f.render());
  assert.match(rendered, /Too many email requests/);
  assert.equal(rendered.includes("provider diagnostic"), false);
  f.unmount();
});

function component(
  name: "AccountEntry" | "AccountCode" | "AccountPassword",
  props: object,
  locale: "en" | "es" = "en",
) {
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  runInNewContext(
    ts.transpileModule(readFileSync(`src/components/${name}.tsx`, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText,
    {
      module,
      exports: module.exports,
      require(path: string) {
        if (path === "react/jsx-runtime") return { jsx, jsxs: jsx };
        if (path === "react")
          return {
            useRef: (value: unknown) => ({ current: value }),
            useState: (value: any) => [
              typeof value === "function" ? value() : value,
              () => {},
            ],
            useEffect: () => {},
          };
        if (path === "react-native")
          return {
            ActivityIndicator: "ActivityIndicator",
            Animated: { View: "Animated.View", Value: class {} },
            Platform: { OS: "web" },
            Pressable: "Pressable",
            Text: "Text",
            TextInput: "TextInput",
            View: "View",
            StyleSheet: { create: (value: object) => value },
          };
        if (path === "react-native-svg")
          return { __esModule: true, default: "Svg", Path: "Path" };
        if (path === "expo-image") return { Image: "Image" };
        if (path === "lucide-react-native") return { X: "X" };
        if (path.endsWith("accountEntry")) return { accountEntryCopy };
        if (path.endsWith("useReducedMotion")) return { useReducedMotion: () => true };
        if (path.endsWith("domain/emailCode"))
          return { emailCodeLength, maskedCodeEmail, sanitizeEmailCode };
        if (path.endsWith("i18n/social")) return { socialCopy };
        if (path.endsWith("LocaleProvider")) return { useLocale: () => ({ locale }) };
        if (path.endsWith("ThemeProvider"))
          return { useTheme: () => ({ C: getPalette("dark") }) };
        if (path.endsWith("typography")) return { systemFontFamily: "System" };
        if (path.endsWith("haptics")) return { haptic: () => {} };
        if (path.endsWith("icon.png")) return "breakaway-icon";
        throw Error(`Unexpected dependency ${path}`);
      },
    },
  );
  return nodes(module.exports[name](props));
}

test("entry has one accessible email field and action, clear control and Enter respect disabled state", () => {
  for (const locale of ["en", "es"] as const) {
    let continues = 0,
      value = "unchanged";
    const props = {
      email: "synthetic@example.test",
      onChangeEmail: (next: string) => {
        value = next;
      },
      onContinue: () => {
        continues++;
      },
    };
    const list = component("AccountEntry", props, locale);
    assert.equal(list.filter((node) => node.type === "TextInput").length, 1);
    const field = list.find((node) => node.type === "TextInput")!;
    assert.equal(field.props.keyboardType, "email-address");
    assert.equal(field.props.autoComplete, "email");
    field.props.onSubmitEditing();
    assert.equal(continues, 1);
    list
      .find(
        (node) => node.props.accessibilityLabel === accountEntryCopy(locale).clearEmail,
      )!
      .props.onPress();
    assert.equal(value, "");
    const disabled = component("AccountEntry", { ...props, email: "invalid" }, locale);
    const action = disabled.find(
      (node) => node.props.accessibilityLabel === accountEntryCopy(locale).continue,
    )!;
    assert.equal(action.props.disabled, true);
    disabled.find((node) => node.type === "TextInput")!.props.onSubmitEditing();
    assert.equal(continues, 1);
    assert.equal(JSON.stringify(list).includes("Google"), false);
    assert.equal(JSON.stringify(list).includes("Apple"), false);
  }
});

test("code uses one eight-digit autofill field, sanitizes full paste and hides email behind the masked helper", () => {
  let value = "",
    submits = 0;
  const props = {
    email: "synthetic@example.test",
    code: "12345678",
    onChangeCode: (next: string) => {
      value = next;
    },
    onVerify: () => {
      submits++;
    },
    busy: false,
    resendSeconds: 30,
  };
  const list = component("AccountCode", props);
  const field = list.find((node) => node.type === "TextInput")!;
  assert.equal(field.props.textContentType, "oneTimeCode");
  assert.equal(field.props.autoComplete, "one-time-code");
  assert.equal(field.props.maxLength, emailCodeLength * 3);
  const inputStyle = Object.assign({}, ...field.props.style);
  assert.equal(inputStyle.opacity, undefined);
  assert.equal(inputStyle.backgroundColor, "transparent");
  assert.equal(inputStyle.outlineWidth, 0);
  assert.equal(list.filter((node) => node.type === "TextInput").length, 1);
  const digits = list.find((node) => node.props["aria-hidden"] === true)!;
  assert.equal(digits.props.children.length, 8);
  assert.equal(digits.props.pointerEvents, "none");
  assert.equal(JSON.stringify(list).includes("synthetic@example.test"), false);
  assert.match(JSON.stringify(list), /Your code was sent to syn\*\*\*\*@example.test/);
  field.props.onChangeText("12 34-56 78");
  assert.equal(value, "12345678");
  field.props.onSubmitEditing();
  assert.equal(submits, 1);
  const invalid = component("AccountCode", { ...props, code: "1234567" });
  invalid.find((node) => node.type === "TextInput")!.props.onSubmitEditing();
  assert.equal(submits, 1);
  assert.ok(
    list.some(
      (node) =>
        node.props.accessibilityState?.disabled &&
        JSON.stringify(node.props.children).includes("Resend in 30s"),
    ),
  );
});

test("rejected code shows red digits and borders with its localized alert before Verify", () => {
  for (const locale of ["en", "es"] as const) {
    const error = socialCopy("invalidCode", locale);
    const props = { email: "synthetic@example.test", code: "12345678", error };
    const list = component("AccountCode", props, locale);
    const digits = list.find((node) => node.props["aria-hidden"] === true)!;
    for (const digit of digits.props.children) {
      assert.equal(
        Object.assign({}, ...digit.props.style).borderColor,
        getPalette("dark").danger,
      );
      assert.equal(
        Object.assign({}, ...digit.props.children.props.style).color,
        getPalette("dark").danger,
      );
    }
    const field = list.find((node) => node.type === "TextInput")!;
    assert.equal(field.props["aria-invalid"], true);
    assert.equal(field.props.accessibilityHint, error);
    assert.equal(field.props.returnKeyType, undefined);
    const alert = list.find((node) => node.props.accessibilityRole === "alert")!;
    assert.equal(alert.props.children, error);
    assert.equal(
      Object.assign({}, ...alert.props.style).color,
      getPalette("dark").danger,
    );
    assert.ok(list.indexOf(alert) < list.findIndex((node) => node.type === "Pressable"));
    const edited = component("AccountCode", { ...props, error: undefined }, locale);
    assert.equal(
      edited.some((node) => node.props.accessibilityRole === "alert"),
      false,
    );
    assert.equal(
      edited.find((node) => node.type === "TextInput")!.props["aria-invalid"],
      false,
    );
  }
});

for (const surface of ["shared", "onboarding"] as const) {
  test(`${surface} code rejection clears on edit/resend and excludes transport/resend failures`, async () => {
    const f = fixture(surface);
    f.get("AccountEntry").onChangeEmail("synthetic@example.test");
    f.get("AccountEntry").onContinue();
    f.requests[0].resolve();
    await f.flush();
    f.get("AccountCode").onChangeCode("12345678");
    f.get("AccountCode").onVerify();
    f.verifications[0].reject(new Error("That code is invalid."));
    await f.flush();
    assert.equal(f.get("AccountCode").error, socialCopy("invalidCode", "en"));
    assert.equal(f.get("AccountCode").code, "12345678");
    assert.equal(
      nodes(f.render()).filter(
        (node) =>
          node.type === "Text" && node.props.children === socialCopy("invalidCode", "en"),
      ).length,
      0,
    );
    f.get("AccountCode").onChangeCode("12345679");
    assert.equal(f.get("AccountCode").error, undefined);
    assert.equal(
      JSON.stringify(f.render()).includes(socialCopy("invalidCode", "en")),
      false,
    );
    f.get("AccountCode").onVerify();
    f.verifications[1].reject(new Error("Network failed to fetch"));
    await f.flush();
    assert.equal(f.get("AccountCode").error, undefined);
    assert.ok(JSON.stringify(f.render()).includes(socialCopy("networkIssue", "en")));
    f.get("AccountCode").onVerify();
    f.verifications[2].reject(new Error("That code expired."));
    await f.flush();
    assert.equal(f.get("AccountCode").error, socialCopy("invalidCode", "en"));
    f.get("AccountCode").onResend();
    f.requests[1].reject(new Error("That code is invalid."));
    await f.flush();
    assert.equal(f.get("AccountCode").error, undefined);
    assert.ok(JSON.stringify(f.render()).includes(socialCopy("invalidCode", "en")));
    f.get("AccountCode").onResend();
    f.requests[2].resolve();
    await f.flush();
    assert.equal(f.get("AccountCode").error, undefined);
    assert.equal(f.get("AccountCode").code, "");
    assert.ok(f.get("AccountCode").resendSeconds > 0);
    f.unmount();
  });
}

test("an available official Apple button replaces only the custom Apple row and preserves Google", () => {
  const nativeButton = { type: "AppleNativeButton", props: {} };
  const rendered = component("AccountEntry", {
    email: "",
    onChangeEmail() {},
    onContinue() {},
    onProvider() {},
    appleButton: nativeButton,
  });
  assert.equal(rendered.filter((node) => node.type === "AppleNativeButton").length, 1);
  assert.equal(
    rendered.filter(
      (node) => node.props.accessibilityLabel === accountEntryCopy("en").google,
    ).length,
    1,
  );
  assert.equal(
    rendered.filter(
      (node) => node.props.accessibilityLabel === accountEntryCopy("en").apple,
    ).length,
    0,
  );
});

test("onboarding header Back returns code to sign-in entry, retains email and fences late verification without leaving onboarding", async () => {
  const f = fixture("onboarding");
  f.get("AccountEntry").onChangeEmail("synthetic@example.test");
  f.get("AccountEntry").onContinue();
  f.requests[0].resolve();
  await f.flush();
  assert.equal(f.get("AccountCode").onChangeEmail, undefined);
  f.get("AccountCode").onChangeCode("12345678");
  f.get("AccountCode").onVerify();
  f.back();
  assert.equal(f.get("AccountCode"), undefined);
  assert.equal(f.get("AccountEntry").email, "synthetic@example.test");
  assert.deepEqual(f.navigationEvents, []);
  f.verifications[0].reject(Error("late verification error"));
  await f.flush();
  assert.equal(f.completions(), 0);
  assert.equal(JSON.stringify(f.render()).includes("late verification error"), false);
  f.back();
  assert.deepEqual(f.navigationEvents, [flowSteps.indexOf("plan")]);
  f.unmount();
});

test("onboarding header Back cannot cancel accepted auth or navigate away while its commit completes", async () => {
  const f = fixture("onboarding");
  f.get("AccountEntry").onChangeEmail("synthetic@example.test");
  f.get("AccountEntry").onContinue();
  f.requests[0].resolve();
  await f.flush();
  f.get("AccountCode").onChangeCode("12345678");
  f.get("AccountCode").onVerify();
  f.accept();
  f.back();
  assert.equal(f.get("AccountCode").code, "12345678");
  assert.equal(f.get("AccountCode").busy, true);
  assert.deepEqual(f.navigationEvents, []);
  f.connection.user = {
    id: "synthetic-owner",
    email: "synthetic@example.test",
    verified: true,
  };
  f.verifications[0].resolve();
  await f.flush();
  assert.equal(f.completions(), 1);
  assert.equal(f.get("AccountEntry"), undefined);
  f.unmount();
});

test("code masking preserves the domain and only the first three local characters, including short and Unicode names", () => {
  assert.equal(maskedCodeEmail("  chris@example.test  "), "chr****@example.test");
  assert.equal(maskedCodeEmail("ab@mail.example.test"), "ab****@mail.example.test");
  assert.equal(maskedCodeEmail("a@example.test"), "a****@example.test");
  assert.equal(maskedCodeEmail("😀abrest@example.test"), "😀ab****@example.test");
  for (const malformed of ["", "private-no-domain", "name@", "@domain.test"])
    assert.equal(maskedCodeEmail(malformed), "****");
  assert.equal(sanitizeEmailCode("12 34-56 78"), "12345678");
  assert.equal(sanitizeEmailCode("12345678901234"), "12345678");
  assert.equal(sanitizeEmailCode("1234567"), "1234567");
});

for (const surface of ["shared", "onboarding"] as const) {
  test(`${surface} password choice is ordinary, keeps OTP default and fences Back/unmount`, async () => {
    const f = fixture(surface);
    assert.ok(f.get("AccountEntry"));
    assert.equal(f.passwordRequests.length, 0);
    f.get("AccountEntry").onChangeEmail(" synthetic@example.test ");
    f.get("AccountEntry").onPassword();
    assert.equal(
      f.requests.length,
      0,
      "switching methods sends no email or password request",
    );
    assert.equal(f.get("AccountPassword").email, " synthetic@example.test ");
    f.get("AccountPassword").onChangePassword("synthetic-password");
    const pane = f.get("AccountPassword");
    pane.onSignIn();
    pane.onSignIn();
    assert.equal(f.passwordRequests.length, 1);
    assert.equal(f.passwordRequests[0].email, "synthetic@example.test");
    assert.equal(f.get("AccountPassword").busy, true);
    f.back();
    assert.equal(f.passwordCancellations(), 1);
    assert.ok(f.get("AccountEntry"));
    f.passwordRequests[0].flight.resolve();
    await f.flush();
    assert.equal(f.completions(), 0);
    assert.ok(f.get("AccountEntry"));
    f.get("AccountEntry").onPassword();
    assert.equal(f.get("AccountPassword").password, "");
    f.get("AccountPassword").onChangePassword("another-synthetic-password");
    f.get("AccountPassword").onSignIn();
    f.unmount();
    assert.equal(f.passwordCancellations(), 2);
    f.passwordRequests[1].flight.resolve();
    await f.flush();
    assert.equal(f.completions(), 0);
  });
}
test("password field uses secure existing-password autofill and keeps password bytes unchanged", () => {
  for (const locale of ["en", "es"] as const) {
    let submitted = 0;
    const tree = component(
      "AccountPassword",
      {
        email: "synthetic@example.test",
        password: "  synthetic password  ",
        onChangeEmail() {},
        onChangePassword() {},
        onSignIn() {
          submitted++;
        },
        onUseCode() {},
        busy: false,
      },
      locale,
    );
    const input = tree.find((n) => n.type === "TextInput" && n.props.secureTextEntry);
    assert.equal(input?.props.autoComplete, "current-password");
    assert.equal(input?.props.textContentType, "password");
    assert.equal(input?.props.autoCorrect, false);
    assert.equal(input?.props.value, "  synthetic password  ");
    input?.props.onSubmitEditing();
    assert.equal(submitted, 1);
    assert.ok(
      tree.some(
        (n) =>
          n.type === "Text" &&
          n.props.children === accountEntryCopy(locale).emailCodeInstead,
      ),
    );
  }
});
