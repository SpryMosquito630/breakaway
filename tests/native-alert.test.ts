import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync("src/utils/alerts.ts", "utf8")
  .replace(/^import .*;\n/, "")
  .replace("export const AppAlert", "const AppAlert");
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
function harness(os: string, response: string | null = null) {
  const calls: unknown[] = [];
  const api = new Function("Platform", "Alert", "window", `${script};return AppAlert;`)(
    { OS: os },
    { alert: (...args: unknown[]) => calls.push(args) },
    {
      prompt: (body: string) => {
        calls.push(body);
        return response;
      },
      confirm: (body: string) => {
        calls.push(body);
        return true;
      },
      alert: (body: string) => calls.push(body),
    },
  );
  return { api, calls };
}

test("native alerts receive all three Practice choices unchanged", () => {
  for (const os of ["ios", "android"]) {
    const app = harness(os);
    const buttons = [
      { text: "Keep", style: "cancel" },
      { text: "Save" },
      { text: "Discard", style: "destructive" },
    ];
    app.api.alert("Leave?", "Paused", buttons, { cancelable: false });
    assert.deepEqual(app.calls, [["Leave?", "Paused", buttons, { cancelable: false }]]);
  }
});

test("browser fallback makes Keep, Save and Discard individually reachable, cancellation stays safe", () => {
  for (const response of ["1", "2", "3", null, "", "invalid", "99"]) {
    const app = harness("web", response);
    const choices: string[] = [];
    app.api.alert("Leave?", "Paused", [
      { text: "Keep", style: "cancel", onPress: () => choices.push("keep") },
      { text: "Save", onPress: () => choices.push("save") },
      { text: "Discard", style: "destructive", onPress: () => choices.push("discard") },
    ]);
    assert.deepEqual(choices, [
      response === "2" ? "save" : response === "3" ? "discard" : "keep",
    ]);
    assert.match(app.calls[0] as string, /1: Keep\n2: Save\n3: Discard/);
  }
});
