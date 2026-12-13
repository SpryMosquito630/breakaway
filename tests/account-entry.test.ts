import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { accountEntryCopy } from "../src/i18n/accountEntry";
import { socialCopy, socialIssueKey } from "../src/i18n/social";
import { getPalette } from "../src/theme/palette";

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
function fixture() {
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
    resetPassword: async () => {},
  };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  const module = { exports: {} as Record<string, any> };
  const compiled = ts.transpileModule(
    readFileSync("src/screens/SocialAccount.tsx", "utf8"),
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
      if (name.endsWith("ThemeProvider")) return { useTheme: () => ({ s: {} }) };
      if (name.endsWith("LocaleProvider")) return { useLocale: () => ({ locale: "en" }) };
      if (name.endsWith("accountEntry")) return { accountEntryCopy };
      if (name.endsWith("i18n/social")) return { socialCopy, socialIssueKey };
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
  let tree: Element;
  function render() {
    do {
      cursor = 0;
      dirty = false;
      effects = [];
      tree = module.exports.SocialAccount({ navigation });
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
    cancellations: () => cancellations,
    accept: () => {
      cancelStatus = "accepted";
    },
    back: () => {
      assert.equal(prevent.enabled, true);
      prevent.callback();
      render();
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
    flush: async () => {
      await new Promise(setImmediate);
      render();
    },
  };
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

test("changing email fences pending verification and clears code before returning to entry", async () => {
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
  f.get("AccountCode").onChangeEmail();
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

test("Back and change-email defer during accepted authentication commit", async () => {
  const f = fixture();
  f.get("AccountEntry").onChangeEmail("synthetic@example.test");
  f.get("AccountEntry").onContinue();
  f.requests[0].resolve();
  await f.flush();
  f.get("AccountCode").onChangeCode("01234567");
  f.get("AccountCode").onVerify();
  f.accept();
  f.get("AccountCode").onChangeEmail();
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
  name: "AccountEntry" | "AccountCode",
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
          return { useRef: () => ({ current: null }), useState: () => [false, () => {}] };
        if (path === "react-native")
          return {
            ActivityIndicator: "ActivityIndicator",
            Pressable: "Pressable",
            Text: "Text",
            TextInput: "TextInput",
            View: "View",
            StyleSheet: { create: (value: object) => value },
          };
        if (path === "expo-image") return { Image: "Image" };
        if (path === "lucide-react-native") return { X: "X" };
        if (path.endsWith("accountEntry")) return { accountEntryCopy };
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

test("code accepts 6–10 digits, sanitizes paste and uses native one-time-code autofill", () => {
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
  assert.equal(field.props.maxLength, 10);
  field.props.onChangeText("12 34-56 78");
  assert.equal(value, "12345678");
  field.props.onSubmitEditing();
  assert.equal(submits, 1);
  const invalid = component("AccountCode", { ...props, code: "12345" });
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
