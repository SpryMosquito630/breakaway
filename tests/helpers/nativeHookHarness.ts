import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

export type NativeNode = { type: any; props: Record<string, any> };
/** A small native boundary: execute actual hooks/handlers with explicit offline dependencies. */
export function nativeHookHarness(
  path: string,
  name: string,
  dependencies: Record<string, any>,
  globals: Record<string, any> = {},
) {
  const slots: any[] = [];
  let cursor = 0;
  let dirty = false;
  let unmounted = false;
  const effects: Array<() => void> = [];
  const same = (a?: any[], b?: any[]) =>
    a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const hooks = {
    useRef(initial: unknown) {
      return (slots[cursor++] ??= { current: initial });
    },
    useState(initial: any) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === "function" ? initial() : initial;
      return [
        slots[i],
        (next: any) => {
          if (unmounted) throw Error("State updated after unmount");
          const value = typeof next === "function" ? next(slots[i]) : next;
          if (!Object.is(value, slots[i])) {
            slots[i] = value;
            dirty = true;
          }
        },
      ];
    },
    useMemo(run: () => unknown, deps: any[]) {
      const i = cursor++;
      if (!same(slots[i]?.deps, deps)) slots[i] = { value: run(), deps };
      return slots[i].value;
    },
    useEffect(run: () => any, deps?: any[]) {
      const i = cursor++;
      const old = slots[i];
      if (!same(old?.deps, deps)) {
        slots[i] = { deps, cleanup: old?.cleanup };
        effects.push(() => {
          old?.cleanup?.();
          slots[i].cleanup = run();
        });
      }
    },
  };
  const module = { exports: {} as any };
  const output = ts.transpileModule(
    readFileSync(path, "utf8") + `\nexport { ${name} as HarnessComponent };`,
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const jsx = (type: any, props: any) => ({ type, props });
  runInNewContext(output, {
    module,
    exports: module.exports,
    console,
    setTimeout,
    clearTimeout,
    ...globals,
    require(request: string) {
      if (request === "react") return hooks;
      if (request === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (request in dependencies) return dependencies[request];
      throw Error(`Missing explicit offline dependency ${request}`);
    },
  });
  let props: any;
  let tree: NativeNode;
  function render(next = props) {
    props = next;
    let passes = 0;
    do {
      dirty = false;
      cursor = 0;
      tree = module.exports.HarnessComponent(props);
      effects.splice(0).forEach((run) => run());
      if (++passes > 30) throw Error("Unsettled render");
    } while (dirty);
    return tree;
  }
  function nodes(node: NativeNode = tree): NativeNode[] {
    if (!node || typeof node !== "object" || !node.props) return [];
    return [
      node,
      ...[node.props.children]
        .flat(8)
        .filter((child) => child && typeof child === "object" && child.props)
        .flatMap((child) => nodes(child)),
    ];
  }
  return {
    render,
    nodes,
    async flush() {
      for (let i = 0; i < 30; i++) {
        await Promise.resolve();
        if (dirty) render();
      }
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
      unmounted = true;
    },
  };
}

export function fakeClock() {
  let now = 0;
  let id = 0;
  const jobs = new Map<number, { at: number; period: number; callback: () => void }>();
  const add = (callback: () => void, ms: number, period: number) => {
    const key = ++id;
    jobs.set(key, { at: now + ms, period, callback });
    return key;
  };
  return {
    now: () => now,
    every: (callback: () => void, ms: number) => add(callback, ms, ms),
    after: (callback: () => void, ms: number) => add(callback, ms, 0),
    clearEvery: (key: unknown) => jobs.delete(key as number),
    clearAfter: (key: unknown) => jobs.delete(key as number),
    jobs,
    advance(ms: number) {
      const target = now + ms;
      for (;;) {
        const next = [...jobs]
          .sort((a, b) => a[1].at - b[1].at)
          .find(([, job]) => job.at <= target);
        if (!next) break;
        const [key, job] = next;
        now = job.at;
        if (job.period) job.at += job.period;
        else jobs.delete(key);
        job.callback();
      }
      now = target;
    },
  };
}
