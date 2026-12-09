/** Owner-authorized live QA. Public Auth/RPC only; credentials stay in memory. */
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createSocialConnection } from "../../src/social/networkCore";
import { socialSupabasePublicConfig as config } from "../../src/social/supabasePublicConfig";
import type { PublicPlayer, SocialPage } from "../../src/social/networkTypes";

const port = 8093;
const origin = `http://127.0.0.1:${port}`;
const run = Date.now().toString(36);
const results: { check: string; pass: boolean }[] = [];
const requests: { path: string; action?: string; status: number }[] = [];
let phase = "Ready for two owner-authorized email aliases";
let busy = false;
let failure = "";
let inspectedCounts: unknown = null;
function account(label: string) {
  const a = {
    label,
    email: "",
    password: randomBytes(30).toString("base64url") + "aA1!",
    raw: null as string | null,
    id: "",
    pending: false,
    verified: false,
    recovering: false,
    handle: `qa_follow_${label.toLowerCase()}_${run}`,
    connection: null as unknown as ReturnType<typeof createSocialConnection>,
  };
  a.connection = connect(a);
  return a;
}
type Account = ReturnType<typeof account>;
function connect(a: { raw: string | null }) {
  const connection = createSocialConnection({
    endpoint: config.url,
    apiKey: config.key,
    read: async () => a.raw,
    write: async (v) => {
      a.raw = v;
    },
    remove: async () => {
      a.raw = null;
    },
    send: (async (url, options) => {
      const body = typeof options?.body === "string" ? JSON.parse(options.body) : {};
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(20000),
      });
      requests.push({
        path: new URL(String(url)).pathname,
        ...(body.action ? { action: body.action } : {}),
        status: response.status,
      });
      return response;
    }) as typeof fetch,
  });
  connection.setAllowed(true);
  return connection;
}
const accounts = [account("A"), account("B")];
const [a, b] = accounts;
async function profile(who: Account, listed: boolean) {
  return who.connection.call<PublicPlayer>("savePublicProfile", {
    name: `QA Follow ${who.label}`,
    handle: who.handle,
    listed,
  });
}
async function player(who: Account, target = who) {
  return who.connection.call<PublicPlayer | null>("getPlayer", { id: target.id });
}
async function following(who: Account, target: Account, desired: boolean) {
  return who.connection.call<PublicPlayer | null>("setFollowing", {
    id: target.id,
    desired,
  });
}
async function counts(
  followingA: number,
  followersA: number,
  followingB: number,
  followersB: number,
) {
  const one = await player(a),
    two = await player(b);
  assert.ok(one && two);
  assert.deepEqual(
    [one.followingCount, one.followerCount, two.followingCount, two.followerCount],
    [followingA, followersA, followingB, followersB],
  );
}
async function check(name: string, action: () => Promise<void>) {
  phase = name;
  try {
    await action();
    results.push({ check: name, pass: true });
  } catch {
    results.push({ check: name, pass: false });
    throw Error(name);
  }
}
async function persist() {
  await writeFile(
    "docs/research/social-live-follow-verification-2026-12-04.json",
    JSON.stringify(
      {
        atUtc: new Date().toISOString(),
        scope:
          "Actual hosted public Auth/RPC using current networkCore; loopback QA harness, not native or full product UI",
        phase,
        results,
        requestCount: requests.length,
        requests,
        accounts: accounts.map((x) => ({
          label: x.label,
          signupRequested: x.pending,
          verified: x.verified,
        })),
        secretsRecorded: false,
        emailsRecorded: false,
        authIdsRecorded: false,
        productUiFollowTested: false,
        nativeTested: false,
        schemaOrSettingsChanged: false,
      },
      null,
      2,
    ) + "\n",
  );
}
async function cleanup() {
  for (const who of accounts) {
    if (!who.verified) continue;
    if (!who.raw) await who.connection.signIn(who.email, who.password);
    const other = who === a ? b : a;
    if (other.verified) {
      await who.connection.call("unblockPlayer", { id: other.id });
      await following(who, other, false);
    }
  }
  for (const who of accounts) if (who.verified) await profile(who, false);
  if (a.verified && b.verified) {
    await counts(0, 0, 0, 0);
    assert.equal(await player(a, b), null);
    assert.equal(await player(b, a), null);
  }
  for (const who of accounts) await who.connection.signOut();
}
async function execute() {
  assert.ok(accounts.every((who) => who.verified));
  try {
    await check("Explicit QA public profiles and discovery", async () => {
      await profile(a, true);
      await profile(b, true);
      await counts(0, 0, 0, 0);
      const search = await a.connection.call<SocialPage<PublicPlayer>>("searchPlayers", {
        query: b.handle,
      });
      assert.ok(search.items.some((item) => item.id === b.id));
    });
    await check("Follow updates both accounts and relationship lists", async () => {
      assert.equal((await following(a, b, true))?.isFollowing, true);
      await counts(1, 0, 0, 1);
      const follows = await a.connection.call<SocialPage<PublicPlayer>>("getFollowing", {
        id: a.id,
      });
      const fans = await b.connection.call<SocialPage<PublicPlayer>>("getFollowers", {
        id: b.id,
      });
      assert.deepEqual(
        follows.items.map((x) => x.id),
        [b.id],
      );
      assert.deepEqual(
        fans.items.map((x) => x.id),
        [a.id],
      );
    });
    await check("Duplicate follow remains one edge", async () => {
      await following(a, b, true);
      await counts(1, 0, 0, 1);
    });
    await check("Fresh client hydration preserves follow", async () => {
      a.connection = connect(a);
      await a.connection.refresh();
      assert.equal((await player(a, b))?.isFollowing, true);
      await counts(1, 0, 0, 1);
    });
    await check("Forced actual Auth token refresh preserves follow", async () => {
      const saved = JSON.parse(a.raw!);
      saved.expiresAt = 0;
      a.raw = JSON.stringify(saved);
      a.connection = connect(a);
      await a.connection.refresh();
      assert.equal((await player(a, b))?.isFollowing, true);
    });
    await check(
      "Sign out rejects access; password re-auth preserves follow",
      async () => {
        await a.connection.signOut();
        await assert.rejects(a.connection.call("getPlayer", {}), /Sign in/);
        await a.connection.signIn(a.email, a.password);
        assert.equal((await player(a, b))?.isFollowing, true);
        await counts(1, 0, 0, 1);
      },
    );
    await check("Unfollow and repeated unfollow update both accounts", async () => {
      assert.equal((await following(a, b, false))?.isFollowing, false);
      await following(a, b, false);
      await counts(0, 0, 0, 0);
    });
    await check("Self, demo and invalid desired follow requests rejected", async () => {
      await assert.rejects(following(a, a, true));
      await assert.rejects(
        a.connection.call("setFollowing", { id: "demo-01", desired: true }),
      );
      await assert.rejects(
        a.connection.call("setFollowing", { id: b.id, desired: "true" }),
      );
      await counts(0, 0, 0, 0);
    });
    await check("Hidden profile cannot be discovered or followed", async () => {
      await profile(b, false);
      assert.equal(await player(a, b), null);
      await assert.rejects(following(a, b, true));
      const search = await a.connection.call<SocialPage<PublicPlayer>>("searchPlayers", {
        query: b.handle,
      });
      assert.equal(search.items.length, 0);
      await profile(b, true);
    });
    await check("Block removes both directions and rejects further follow", async () => {
      await following(a, b, true);
      await following(b, a, true);
      await counts(1, 1, 1, 1);
      await b.connection.call("blockPlayer", { id: a.id });
      await counts(0, 0, 0, 0);
      assert.equal(await player(a, b), null);
      assert.equal(await player(b, a), null);
      await assert.rejects(following(a, b, true));
      await assert.rejects(following(b, a, true));
      const blocks = await b.connection.call<SocialPage<PublicPlayer>>("getBlocked", {});
      assert.ok(blocks.items.some((x) => x.id === a.id));
    });
    await check("Unblock restores visibility without restoring follow", async () => {
      await b.connection.call("unblockPlayer", { id: a.id });
      await counts(0, 0, 0, 0);
      assert.equal((await player(a, b))?.isFollowing, false);
      await following(a, b, true);
      await counts(1, 0, 0, 1);
    });
  } finally {
    await check(
      "Teardown clears both edges and blocks, hides QA profiles, signs out",
      cleanup,
    );
    phase = results.every((x) => x.pass)
      ? "PASS: all live checks and teardown complete"
      : "FAIL: inspect sanitized results";
    await persist();
  }
}
const html = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Live social QA</title><style>body{font:18px system-ui;max-width:740px;margin:40px auto;padding:20px;background:#f4f4ef;color:#163d2b}section{padding:20px 0;border-bottom:1px solid #ccc}input,button{font:inherit;padding:10px;margin:5px}pre{white-space:pre-wrap}button{cursor:pointer}</style><h1>Live social QA</h1><p>Actual hosted Auth/RPC. Use two new, owner-authorized email aliases. Passwords and sessions stay in server memory. No existing account password is changed.</p>${["A", "B"].map((label) => `<section><h2>Account ${label}</h2><input id=email${label} type=email placeholder="Owner-authorized email alias" autocomplete=off><button onclick="act('signup','${label}')">Create ${label}</button><br><input id=code${label} type=password inputmode=numeric placeholder="Email confirmation code" autocomplete=off><button onclick="act('verify','${label}')">Verify ${label}</button><button onclick="copyPassword('${label}')">Copy test password ${label}</button><button onclick="act('recover','${label}')">Recover QA password ${label}</button></section>`).join("")}<section><button onclick="act('loginCheck')">Check QA password logins</button><button onclick="act('prepare')">Publish QA profiles for app UI checks</button><button onclick="act('inspect')">Inspect live QA counts</button><button onclick="act('run')">Run live checks and teardown</button><button onclick="act('cleanup')">Cleanup QA profiles</button></section><pre id=status>Loading</pre><script>async function status(){document.getElementById('status').textContent=JSON.stringify(await(await fetch('/status')).json(),null,2)}async function copyPassword(label){const r=await fetch('/secret',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({label})});if(r.ok)await navigator.clipboard.writeText(await r.text())}async function act(action,label){const data={action,label,email:label?document.getElementById('email'+label).value:'',code:label?document.getElementById('code'+label).value:''};if(label)document.getElementById('code'+label).value='';await fetch('/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});await status()}setInterval(status,1500);status();</script>`;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.headers.host !== `127.0.0.1:${port}`) {
    res.writeHead(403).end();
    return;
  }
  if (req.method === "GET" && req.url === "/") {
    res.setHeader("Content-Type", "text/html;charset=utf-8");
    res.end(html);
    return;
  }
  if (req.method === "GET" && req.url === "/status") {
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        phase,
        busy,
        failure,
        accounts: accounts.map((x) => ({
          label: x.label,
          pending: x.pending,
          verified: x.verified,
        })),
        inspectedCounts,
        results,
        requestCount: requests.length,
      }),
    );
    return;
  }
  if (
    req.method !== "POST" ||
    !["/action", "/secret"].includes(req.url ?? "") ||
    req.headers.origin !== origin ||
    busy
  ) {
    res.writeHead(403).end();
    return;
  }
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4000) {
      res.writeHead(413).end();
      return;
    }
  }
  busy = true;
  failure = "";
  try {
    const body = JSON.parse(raw);
    const who = accounts.find((x) => x.label === body.label);
    if (req.url === "/secret" && who?.verified) {
      res.setHeader("Content-Type", "text/plain");
      res.end(who.password);
      return;
    }
    if (body.action === "signup" && who) {
      if (who.pending || who.verified)
        throw Error("Signup already requested; use confirmation code");
      assert.match(body.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      assert.ok(!accounts.some((x) => x !== who && x.email === body.email));
      who.email = body.email;
      phase = `Requesting signup ${who.label}`;
      const user = await who.connection.signUp(who.email, who.password);
      who.id = user.id;
      who.pending = true;
      who.verified = user.verified;
      phase = `Signup ${who.label} requested; enter emailed code`;
    } else if (body.action === "verify" && who?.pending) {
      assert.match(body.code, /^\d{6,10}$/);
      if (who.recovering) {
        await who.connection.recoverPassword(who.email, body.code, who.password);
        who.recovering = false;
      } else {
        await who.connection.verifyEmail(who.email, body.code);
      }
      const user = who.connection.getSnapshot().user;
      assert.ok(user);
      who.id = user.id;
      who.verified = user.verified;
      phase = `Account ${who.label} verified`;
    } else if (body.action === "recover" && who?.verified) {
      who.password = randomBytes(30).toString("base64url") + "aA1!";
      await who.connection.resetPassword(who.email);
      who.recovering = true;
      phase = `Account ${who.label} recovery requested: enter recovery code, then Verify ${who.label}`;
    } else if (body.action === "loginCheck") {
      for (const who of accounts) {
        assert.ok(who.verified);
        const user = await who.connection.signIn(who.email, who.password);
        assert.equal(user.id, who.id);
        assert.equal(user.verified, true);
      }
      phase = "Both QA password logins passed";
    } else if (body.action === "prepare") {
      assert.ok(accounts.every((x) => x.verified));
      await profile(a, true);
      await profile(b, true);
      phase = "QA profiles published; app UI login is ready";
    } else if (body.action === "inspect") {
      inspectedCounts = await Promise.all(
        accounts.map(async (x) => {
          const p = await player(x);
          return {
            label: x.label,
            followers: p?.followerCount,
            following: p?.followingCount,
            listed: p?.listed,
          };
        }),
      );
    } else if (body.action === "run") {
      await execute();
    } else if (body.action === "cleanup") {
      await cleanup();
      phase = "Cleanup complete";
      await persist();
    } else throw Error("Action unavailable");
    res.writeHead(200).end("ok");
  } catch (error) {
    // Only fixed operation labels are exposed; hosted errors could contain PII.
    failure = `Operation failed during ${phase}`;
    console.log(failure);
    if (bodylessError(error)) failure += " (local input/state assertion)";
    await persist();
    res.writeHead(400).end("failed; inspect status");
  } finally {
    busy = false;
  }
});
function bodylessError(error: unknown) {
  return error instanceof assert.AssertionError;
}
server.listen(port, "127.0.0.1", () =>
  console.log(`Live QA ready at ${origin}; no credentials logged.`),
);
