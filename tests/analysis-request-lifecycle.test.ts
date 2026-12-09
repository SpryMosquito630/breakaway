import test from "node:test";
import assert from "node:assert/strict";
import {
  runAnalysisRequest,
  type AnalysisRequestEvent,
} from "../src/coachAi/analysisRequestLifecycle";

test("diagnostics begin at actual dispatch and complete only after accepted contract", async () => {
  const events: AnalysisRequestEvent[] = [];
  const result = await runAnalysisRequest({
    signal: new AbortController().signal,
    enabled: true,
    record: (event) => events.push(event),
    perform: async (dispatched) => {
      assert.deepEqual(events, []);
      dispatched();
      dispatched();
      return 2;
    },
    accept: (value) => {
      assert.deepEqual(events, ["analysis.requested"]);
      return value;
    },
  });
  assert.equal(result, 2);
  assert.deepEqual(events, ["analysis.requested", "analysis.completed"]);
});
test("validation, auth preparation, cancellation before send do not create a request", async () => {
  const events: AnalysisRequestEvent[] = [];
  await assert.rejects(
    runAnalysisRequest({
      signal: new AbortController().signal,
      enabled: true,
      record: (event) => events.push(event),
      perform: async () => {
        throw Error("not dispatched");
      },
      accept: (v) => v,
    }),
  );
  assert.deepEqual(events, []);
});
test("provider or contract rejection after dispatch counts failed and aborted dispatch counts cancelled", async () => {
  for (const outcome of ["provider", "contract", "cancel"] as const) {
    const abort = new AbortController();
    const events: AnalysisRequestEvent[] = [];
    await assert.rejects(
      runAnalysisRequest({
        signal: abort.signal,
        enabled: true,
        record: (event) => events.push(event),
        perform: async (dispatched) => {
          dispatched();
          if (outcome === "provider") throw Error("provider refusal");
          if (outcome === "cancel") abort.abort();
          return 1;
        },
        accept: () => {
          throw Error("invalid result");
        },
      }),
    );
    assert.deepEqual(events, [
      "analysis.requested",
      outcome === "cancel" ? "analysis.cancelled" : "analysis.failed",
    ]);
  }
});
test("disabled diagnostics path stays silent and recorder failures cannot block analysis", async () => {
  const events: AnalysisRequestEvent[] = [];
  assert.equal(
    await runAnalysisRequest({
      signal: new AbortController().signal,
      enabled: false,
      record: (e) => events.push(e),
      perform: async (dispatched) => {
        dispatched();
        return 1;
      },
      accept: (v) => v,
    }),
    1,
  );
  assert.deepEqual(events, []);
  assert.equal(
    await runAnalysisRequest({
      signal: new AbortController().signal,
      enabled: true,
      record: () => {
        throw Error("store unavailable");
      },
      perform: async (dispatched) => {
        dispatched();
        return 2;
      },
      accept: (v) => v,
    }),
    2,
  );
});
