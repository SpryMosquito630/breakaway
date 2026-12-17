import test from "node:test";
import assert from "node:assert/strict";
import {
  createAccountDeletion,
  type PendingDeletion,
} from "../src/social/accountDeletionCore";
function fixture() {
  let pending: PendingDeletion | null = null;
  let revision = 1;
  let userId: string | undefined = "player-a";
  let clears = 0;
  const requests: RequestInit[] = [];
  const responses: { status: number; body: unknown }[] = [];
  let afterSend = () => {};
  let stalled = false;
  const remove = createAccountDeletion({
    base: "https://example.com/account",
    connection: {
      getAiCredential: async () => ({
        userId: userId!,
        accessToken: "verified-a",
        revision,
      }),
      getRevision: () => revision,
      getSnapshot: () => ({ user: userId ? { id: userId } : null }),
    },
    read: async () => pending,
    write: async (value) => {
      pending = value;
    },
    remove: async () => {
      pending = null;
    },
    randomId: () => "synthetic-request-id",
    appleProof: async () => ({ code: "synthetic-apple-code", nonce: "nonce" }),
    requestTimeoutMs: 10,
    send: async (_input, init) => {
      if (stalled)
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        });
      requests.push(init!);
      afterSend();
      const response = responses.shift()!;
      if (!response) throw Error("network lost");
      return new Response(JSON.stringify(response.body), { status: response.status });
    },
  });
  return {
    remove,
    requests,
    responses,
    get pending() {
      return pending;
    },
    get clears() {
      return clears;
    },
    clear: async () => {
      clears++;
    },
    switchAccount() {
      userId = "player-b";
      revision++;
    },
    signOut() {
      userId = undefined;
      revision++;
    },
    setStalled(value: boolean) {
      stalled = value;
    },
    onSend(callback: () => void) {
      afterSend = callback;
    },
  };
}
test("only explicit server deletion receipt permits local erase; a 401 never does", async () => {
  const f = fixture();
  f.responses.push({ status: 401, body: { error: { code: "auth_required" } } });
  await assert.rejects(f.remove(f.clear));
  assert.equal(f.clears, 0);
  assert.equal(f.pending, null);
});
test("lost reply retries exact bearer and operation before any local erase", async () => {
  const f = fixture();
  await assert.rejects(f.remove(f.clear));
  assert.equal(f.clears, 0);
  assert.equal(f.pending?.remoteDeleted, false);
  f.responses.push({ status: 200, body: { deleted: true } });
  await f.remove(f.clear);
  assert.equal(f.clears, 1);
  assert.equal(f.pending, null);
  assert.deepEqual(f.requests[0], f.requests[1]);
  assert.equal(JSON.parse(f.requests[1].body as string).userId, undefined);
});
test("account switch during reply fences local data removal and retained capability cannot delete next account", async () => {
  const f = fixture();
  f.responses.push({ status: 200, body: { deleted: true } });
  f.onSend(f.switchAccount);
  await assert.rejects(f.remove(f.clear), { code: "account_changed" });
  assert.equal(f.clears, 0);
  await assert.rejects(f.remove(f.clear), { code: "account_changed" });
  assert.equal(f.requests.length, 1);
});
test("failed local reset retries only cleanup after confirmed deletion, including after signout", async () => {
  const f = fixture();
  f.responses.push({ status: 200, body: { deleted: true } });
  await assert.rejects(
    f.remove(async () => {
      f.signOut();
      throw Error("disk full");
    }),
  );
  assert.equal(f.pending?.remoteDeleted, true);
  await f.remove(f.clear);
  assert.equal(f.requests.length, 1);
  assert.equal(f.clears, 1);
});
test("Apple authorization is requested only after authenticated server challenge; failed revoke never erases local state", async () => {
  const f = fixture();
  f.responses.push(
    { status: 409, body: { error: { code: "apple_reauthentication_required" } } },
    { status: 503, body: { error: { code: "deletion_unavailable" } } },
  );
  await assert.rejects(f.remove(f.clear));
  assert.equal(f.clears, 0);
  assert.deepEqual(JSON.parse(f.requests[1].body as string).apple, {
    code: "synthetic-apple-code",
    nonce: "nonce",
  });
});

test("a stalled transport aborts without erasing local data and leaves exact request resumable", async () => {
  const f = fixture();
  f.setStalled(true);
  await assert.rejects(f.remove(f.clear), { name: "AbortError" });
  assert.equal(f.clears, 0);
  assert.equal(f.pending?.remoteDeleted, false);
  f.setStalled(false);
  f.responses.push({ status: 200, body: { deleted: true } });
  await f.remove(f.clear);
  assert.equal(f.clears, 1);
});
