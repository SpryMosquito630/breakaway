import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import {
  createReplayThumbnailCache,
  thumbnailAbortError,
} from "../src/replays/thumbnailCache";

const tick = () => new Promise(setImmediate);
test("thumbnail extraction is serial, cancels hidden/deleted work and never resurrects a cleared image", async () => {
  const jobs: { id: string; signal: AbortSignal; finish: (value: string) => void }[] = [];
  const disposed: string[] = [];
  const cache = createReplayThumbnailCache<string>(
    (id, signal) => new Promise((resolve) => jobs.push({ id, signal, finish: resolve })),
    (value) => disposed.push(value),
    2,
  );
  const signal = new AbortController().signal;
  const first = cache.get("one", signal);
  const second = cache.get("two", signal);
  await tick();
  assert.equal(jobs.length, 1);
  jobs[0].finish("image-one");
  assert.equal(await first, "image-one");
  await tick();
  assert.equal(jobs.length, 2);
  cache.prune(["one"]);
  assert.equal(jobs[1].signal.aborted, true);
  jobs[1].finish("image-two");
  assert.equal(await second, null);
  assert.deepEqual(disposed, ["image-two"]);
  const pending = cache.get("three", signal);
  await tick();
  cache.clear();
  assert.equal(jobs[2].signal.aborted, true);
  jobs[2].finish("image-three");
  assert.equal(await pending, null);
  assert.deepEqual(disposed, ["image-two", "image-one", "image-three"]);
  const again = cache.get("one", signal);
  await tick();
  assert.equal(jobs.length, 4);
  jobs[3].finish("new-one");
  await again;
  cache.clear();
});

test("static thumbnail cache is bounded and canceled queued work never opens media", async () => {
  const created: string[] = [],
    disposed: string[] = [];
  const cache = createReplayThumbnailCache(
    async (id) => {
      created.push(id);
      return id;
    },
    (value) => disposed.push(value),
    2,
  );
  const signal = new AbortController().signal;
  await cache.get("a", signal);
  await cache.get("b", signal);
  await cache.get("c", signal);
  assert.deepEqual(disposed, ["a"]);
  await cache.get("b", signal);
  assert.deepEqual(created, ["a", "b", "c"]);
  const abort = new AbortController();
  const canceled = cache.get("d", abort.signal);
  abort.abort();
  assert.equal(await canceled, null);
  assert.deepEqual(created, ["a", "b", "c"]);
  cache.clear();
  assert.deepEqual(disposed, ["a", "b", "c"]);
});

function nativeAdapter(failCreation = false) {
  let finishOpen!: (uri: string) => void;
  const opening = new Promise<string>((resolve) => (finishOpen = resolve));
  const released: string[] = [];
  let leases = 0,
    players = 0;
  let removed = 0,
    releasedPlayers = 0,
    releasedImages = 0;
  let status = "loading";
  let notifyStatus: ((event: { status: string }) => void) | null = null;
  const times: number[] = [];
  const image = { release: () => releasedImages++ };
  let fireTimeout = () => {};
  const module = { exports: {} as any };
  const source = ts.transpileModule(readFileSync("src/replays/thumbnails.ts", "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  runInNewContext(source, {
    module,
    exports: module.exports,
    AbortController,
    setTimeout: (callback: () => void, ms: number) => {
      fireTimeout = callback;
      return setTimeout(callback, ms);
    },
    clearTimeout,
    require: (name: string) => {
      if (name === "./thumbnailCache")
        return { createReplayThumbnailCache, thumbnailAbortError };
      if (name === "./storage")
        return {
          replays: {
            retain: () => {
              leases++;
              return () => leases--;
            },
            open: () => opening,
            release: (uri: string) => released.push(uri),
          },
        };
      if (name === "expo-video")
        return {
          createVideoPlayer: () => {
            players++;
            if (failCreation) throw Error("No decoder");
            return {
              muted: true,
              get status() {
                return status;
              },
              duration: 7,
              release() {
                releasedPlayers++;
              },
              addListener: (_name: string, callback: typeof notifyStatus) => {
                notifyStatus = callback;
                return {
                  remove: () => {
                    removed++;
                    notifyStatus = null;
                  },
                };
              },
              replaceAsync: async () => {},
              generateThumbnailsAsync: async (time: number) => {
                times.push(time);
                return [image];
              },
            };
          },
        };
      throw Error(name);
    },
  });
  return {
    cache: module.exports.replayThumbnails as ReturnType<
      typeof createReplayThumbnailCache
    >,
    finishOpen,
    image,
    times,
    ready: () => {
      status = "readyToPlay";
      notifyStatus?.({ status });
    },
    fireTimeout: () => fireTimeout(),
    removed: () => removed,
    releasedPlayers: () => releasedPlayers,
    releasedImages: () => releasedImages,
    released,
    leases: () => leases,
    players: () => players,
  };
}

test("native cancellation during saved file open releases its lease/URI without creating a player", async () => {
  const adapter = nativeAdapter();
  const abort = new AbortController();
  const task = adapter.cache.get("replay-one", abort.signal);
  await tick();
  abort.abort();
  adapter.finishOpen("file:local.mp4");
  assert.equal(await task, null);
  assert.equal(adapter.leases(), 0);
  assert.equal(adapter.players(), 0);
  assert.deepEqual(adapter.released, ["file:local.mp4"]);
});

test("native decoder creation failure still releases the saved URI and lease", async () => {
  const adapter = nativeAdapter(true);
  const task = adapter.cache.get("replay-one", new AbortController().signal);
  adapter.finishOpen("file:local.mp4");
  assert.equal(await task, null);
  assert.equal(adapter.leases(), 0);
  assert.deepEqual(adapter.released, ["file:local.mp4"]);
});

test("native thumbnails wait for ready after replace resolves, use a decodable early frame and retain the image beyond player release", async () => {
  const adapter = nativeAdapter();
  const task = adapter.cache.get("replay-one", new AbortController().signal);
  adapter.finishOpen("file:local.mp4");
  await tick();
  assert.deepEqual(adapter.times, []);
  adapter.ready();
  assert.equal(await task, adapter.image);
  assert.deepEqual(adapter.times, [0.5]);
  assert.equal(adapter.removed(), 1);
  assert.equal(adapter.releasedPlayers(), 1);
  assert.equal(adapter.releasedImages(), 0);
  assert.equal(adapter.leases(), 0);
  adapter.cache.clear();
  assert.equal(adapter.releasedImages(), 1);
});

test("native readiness abort and timeout both remove listeners and release player, URI and lease", async () => {
  for (const stop of ["abort", "timeout"]) {
    const adapter = nativeAdapter();
    const abort = new AbortController();
    const task = adapter.cache.get("replay-one", abort.signal);
    adapter.finishOpen("file:local.mp4");
    await tick();
    if (stop === "abort") abort.abort();
    else adapter.fireTimeout();
    assert.equal(await task, null);
    assert.deepEqual(adapter.times, []);
    assert.equal(adapter.removed(), 1);
    assert.equal(adapter.releasedPlayers(), 1);
    assert.equal(adapter.leases(), 0);
    assert.deepEqual(adapter.released, ["file:local.mp4"]);
  }
});
