import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createShotTransferGate } from "../src/domain/shotTransfer";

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

test("screen discovery and upload share the approved boundary with no mount-time analysis", () => {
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
  assert.equal(analysisCalls.length, 1);
  const approved = analysisCalls[0].parent.parent;
  assert.ok(ts.isCallExpression(approved));
  assert.equal(approved.expression.getText(source), "transferGate.approve");
  for (const name of [
    "discoverService",
    "prepareShotReview",
    "requestService",
    "clipForm",
  ])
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
  assert.equal(
    calls.some((node) => node.expression.getText(source).endsWith(".automatic")),
    false,
  );
});
