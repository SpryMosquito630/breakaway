import test from "node:test";
import assert from "node:assert/strict";
import { createSocialConnection } from "../src/social/networkCore";
const wait = () => new Promise(setImmediate);
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
const a = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "synthetic-a@example.test",
  email_confirmed_at: "2026-12-01",
  is_anonymous: false,
};
const b = {
  ...a,
  id: "22222222-2222-4222-8222-222222222222",
  email: "synthetic-b@example.test",
};
const tokens = (user = a) => ({
  user,
  access_token: `id-${user.id}`,
  refresh_token: `refresh-${user.id}`,
  expires_in: 3600,
});
function harness(options?: { write?: (value: string) => Promise<void> }) {
  let raw: string | null = null;
  const flights: ReturnType<typeof deferred<Response>>[] = [];
  const connection = createSocialConnection({
    endpoint: "https://synthetic.example",
    apiKey: "sb_publishable_synthetic",
    read: async () => raw,
    write: async (v) => {
      await options?.write?.(v);
      raw = v;
    },
    remove: async () => {
      raw = null;
    },
    send: (async (url, init) => {
      if (String(url).includes("grant_type=password")) {
        const flight = deferred<Response>();
        flights.push(flight);
        return flight.promise;
      }
      const owner = (init?.headers as Record<string, string>)?.Authorization?.includes(
        b.id,
      )
        ? b
        : a;
      return new Response(JSON.stringify(owner), { status: 200 });
    }) as typeof fetch,
  });
  connection.setAllowed(true);
  return { connection, flights, raw: () => raw };
}
test("cancelled password sign-in cannot persist or reveal a late session", async () => {
  for (const boundary of ["Back", "unmount"] as const) {
    const h = harness();
    const task = h.connection.signIn(a.email, "synthetic-password");
    await wait();
    assert.equal(h.connection.cancelPasswordSignIn(), "cancelled", boundary);
    h.flights[0].resolve(new Response(JSON.stringify(tokens()), { status: 200 }));
    await assert.rejects(task, /account changed/);
    assert.equal(h.connection.getSnapshot().user, null);
    assert.equal(h.raw(), null);
  }
});
test("an older password response cannot replace a newer account", async () => {
  const h = harness();
  const first = h.connection.signIn(a.email, "synthetic-password-a");
  await wait();
  const firstRejected = assert.rejects(first, /account changed/);
  const second = h.connection.signIn(b.email, "synthetic-password-b");
  await wait();
  h.flights[1].resolve(new Response(JSON.stringify(tokens(b)), { status: 200 }));
  assert.equal((await second).id, b.id);
  h.flights[0].resolve(new Response(JSON.stringify(tokens(a)), { status: 200 }));
  await firstRejected;
  assert.equal(h.connection.getSnapshot().user?.id, b.id);
  assert.equal(JSON.parse(h.raw()!).user.id, b.id);
  assert.equal(h.raw()?.includes("synthetic-password"), false);
});
test("password cancellation is idle outside its own authentication flight", async () => {
  const h = harness();
  assert.equal(h.connection.cancelPasswordSignIn(), "idle");
  const task = h.connection.signIn(a.email, "synthetic-password");
  await wait();
  h.flights[0].resolve(new Response(JSON.stringify(tokens()), { status: 200 }));
  await task;
  assert.equal(h.connection.cancelPasswordSignIn(), "idle");
  assert.equal(h.connection.getSnapshot().user?.id, a.id);
});

test("Back during staged password persistence cannot restore new credentials", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  const h = harness({
    write: async (value) => {
      if (JSON.parse(value).pendingEmailCode === true) {
        entered.resolve();
        await release.promise;
      }
    },
  });
  const task = h.connection.signIn(a.email, "synthetic-password");
  await wait();
  h.flights[0].resolve(new Response(JSON.stringify(tokens()), { status: 200 }));
  await entered.promise;
  assert.equal(h.connection.cancelPasswordSignIn(), "cancelled");
  release.resolve();
  await assert.rejects(task, /account changed/);
  assert.equal(h.raw(), null);
  assert.equal(h.connection.getSnapshot().user, null);
});

test("Back after password acceptance defers until its credential commit completes", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  const h = harness({
    write: async (value) => {
      if (JSON.parse(value).pendingEmailCode !== true) {
        entered.resolve();
        await release.promise;
      }
    },
  });
  const task = h.connection.signIn(a.email, "synthetic-password");
  await wait();
  h.flights[0].resolve(new Response(JSON.stringify(tokens()), { status: 200 }));
  await entered.promise;
  assert.equal(h.connection.cancelPasswordSignIn(), "accepted");
  assert.equal(h.connection.getSnapshot().user?.id, a.id);
  release.resolve();
  assert.equal((await task).id, a.id);
  assert.equal(JSON.parse(h.raw()!).user.id, a.id);
});
