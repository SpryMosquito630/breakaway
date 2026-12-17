import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createShotTransferGate } from "../src/domain/shotTransfer";
import { automaticShotUploadAllowed } from "../src/domain/shotDisclosure";

test("selecting a clip and requesting analysis never calls the network before approval", async () => {
  const gate = createShotTransferGate<string>();
  const network: string[] = [];
  const transfer = async (clip: string) => {
    network.push(clip);
  };
  assert.equal(await gate.approve(transfer), false);
  gate.request("selected-video");
  await Promise.resolve();
  assert.deepEqual(network, []);
  assert.equal(await gate.approve(transfer), true);
  assert.deepEqual(network, ["selected-video"]);
  // Readiness changes, retries and a second press do not inherit the approval.
  assert.equal(await gate.approve(transfer), false);
  assert.deepEqual(network, ["selected-video"]);
});

test("cancel, blur and replacement cannot retain an upload approval", async () => {
  const gate = createShotTransferGate<null>();
  let calls = 0;
  const transfer = async () => {
    calls++;
  };
  gate.request(null);
  gate.cancel();
  assert.equal(await gate.approve(transfer), false);
  gate.request(null);
  gate.dispose();
  assert.equal(await gate.approve(transfer), false);
  const replacement = createShotTransferGate<null>();
  assert.equal(await replacement.approve(transfer), false);
  // React's development effect remount may reactivate the gate, never its request.
  gate.activate();
  assert.equal(await gate.approve(transfer), false);
  assert.equal(calls, 0);
});

test("approval is consumed before dispatch and failure requires a fresh disclosure", async () => {
  const gate = createShotTransferGate<{ player: number }>();
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const sent: number[] = [];
  const transfer = async ({ player }: { player: number }) => {
    sent.push(player);
    await blocked;
    throw Error("offline");
  };
  gate.request({ player: 1 });
  const first = gate.approve(transfer);
  assert.equal(await gate.approve(transfer), false);
  release();
  await assert.rejects(first, /offline/);
  assert.equal(await gate.approve(transfer), false);
  assert.deepEqual(sent, [1]);
  gate.request({ player: 2 });
  await gate.approve(async ({ player }) => {
    sent.push(player);
  });
  assert.deepEqual(sent, [1, 2]);
});

test("capture consent or explicit sharing approval fences every media upload", () => {
  const source = ts.createSourceFile(
    "ShotAnalysis.tsx",
    readFileSync("src/screens/ShotAnalysis.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const calls: ts.CallExpression[] = [];
  let targetBranch: ts.IfStatement | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) calls.push(node);
    if (
      ts.isIfStatement(node) &&
      node.expression.getText(source) ===
        "!selectedTarget && targetSelectionAvailable(service)"
    )
      targetBranch = node;
    ts.forEachChild(node, visit);
  };
  visit(source);
  function insideFunction(node: ts.Node, name: string) {
    for (let parent: ts.Node | undefined = node.parent; parent; parent = parent.parent)
      if (ts.isFunctionDeclaration(parent) && parent.name?.text === name) return true;
    return false;
  }
  const analysisCalls = calls.filter(
    (node) => node.expression.getText(source) === "analyzeBody",
  );
  assert.equal(analysisCalls.length, 3);
  const immediate = analysisCalls.find((call) =>
    insideFunction(call, "approveTransfer"),
  )!;
  const dismissed = analysisCalls.find((call) =>
    insideFunction(call, "sharingDismissed"),
  )!;
  assert.ok(
    immediate && dismissed,
    "explicit approval and its native completion retain the exact-offer guards",
  );
  const captured = analysisCalls.find((call) => insideFunction(call, "requestAnalysis"))!;
  assert.ok(captured, "the disclosed capture action can start its own upload");
  let captureGuard: ts.Node = captured;
  while (!ts.isIfStatement(captureGuard)) captureGuard = captureGuard.parent!;
  assert.equal(
    captureGuard.expression.getText(source),
    "automaticShotUploadAllowed(service, clip.uploadConsent)",
  );
  let approved: ts.Node | undefined = immediate.parent;
  while (
    approved &&
    !(
      ts.isCallExpression(approved) &&
      approved.expression.getText(source) === "transferGate.approve"
    )
  )
    approved = approved.parent;
  assert.ok(approved && ts.isCallExpression(approved));
  assert.equal(approved.expression.getText(source), "transferGate.approve");
  let dismissalOwner: ts.Node = dismissed;
  while (!ts.isFunctionDeclaration(dismissalOwner))
    dismissalOwner = dismissalOwner.parent!;
  const dismissalSource = dismissalOwner.getText(source);
  assert.ok(
    dismissalSource.includes("pending.approval !== expected"),
    "native completion requires the exact consumed offer",
  );
  assert.ok(
    dismissalSource.includes("pending.run !== analysisRun.current"),
    "native completion cannot inherit another operation",
  );
  for (const call of calls.filter(
    (node) => node.expression.getText(source) === "discoverService",
  ))
    assert.ok(
      insideFunction(call, "requestAnalysis") || insideFunction(call, "analyzeBody"),
    );
  for (const name of ["prepareShotReview", "requestService", "clipForm"])
    for (const call of calls.filter((node) => node.expression.getText(source) === name))
      assert.ok(insideFunction(call, "analyzeBody"), `${name} must wait for approval`);
  assert.ok(targetBranch && ts.isBlock(targetBranch.thenStatement));
  assert.ok(targetBranch.thenStatement.statements.some(ts.isReturnStatement));
  for (const name of ["clipForm", "prepareShotReview", "requestService"])
    for (const call of calls.filter((node) => node.expression.getText(source) === name))
      assert.ok(
        call.pos > targetBranch.end,
        `${name} must wait for the local player choice`,
      );
  const automatic = calls.filter(
    (node) => node.expression.getText(source) === "analysisStart.automatic",
  );
  assert.equal(automatic.length, 1);
  const autoBranch = automatic[0].parent;
  assert.ok(ts.isIfStatement(autoBranch));
  assert.equal(autoBranch.thenStatement.getText(source), "requestAnalysis();");
});

test("a stale disclosure cannot approve or consume a new provider/player offer", async () => {
  const gate = createShotTransferGate<object>();
  const old = { provider: "gemini" },
    current = { provider: "openai" };
  let sent = 0;
  gate.request(old);
  gate.request(current);
  assert.equal(
    await gate.approve(async () => {
      sent++;
    }, old),
    false,
  );
  assert.equal(sent, 0);
  assert.equal(
    await gate.approve(async () => {
      sent++;
    }, current),
    true,
  );
  assert.equal(sent, 1);
});

test("inline capture consent applies only to the named account OpenAI service", () => {
  const account = {
    base: "https://account.invalid",
    accountHosted: true,
    accountRequired: true,
    shotReviewAvailable: true,
    shotReviewProvider: "openai",
  };
  assert.equal(automaticShotUploadAllowed(account, "openai"), true);
  assert.equal(automaticShotUploadAllowed(account, undefined), false);
  for (const change of [
    { accountHosted: false },
    { accountRequired: false },
    { shotReviewProvider: "gemini" },
    { shotReviewAvailable: false },
    { shotReviewProvider: null },
  ])
    assert.equal(automaticShotUploadAllowed({ ...account, ...change }, "openai"), false);
});
