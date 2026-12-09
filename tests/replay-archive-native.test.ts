// Executes the actual native adapter against an in-memory Expo filesystem. Device IO
// semantics, picker/share UI and low-memory behavior still need device verification.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createHash } from "node:crypto";
import * as archive from "../src/replays/archive";
import type * as archiveFile from "../src/replays/archiveFile";
import * as repository from "../src/replays/repository";
import type { ReplayInput, SavedReplay } from "../src/replays/repository";
function nativeFixture() {
  const nodes = new Map<string, Uint8Array | null>();
  const text = new TextEncoder(),
    decode = new TextDecoder();
  let maxRead = 0,
    maxWrite = 0;
  let shared: Uint8Array | null = null;
  let fault = "",
    onCopy: (() => void) | null = null;
  let onRead: (() => void) | null = null;
  const path = (parts: any[]) =>
    parts
      .map((x) => (typeof x === "string" ? x : x.uri))
      .join("/")
      .replace(/\/+/g, "/");
  class Directory {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = path(parts);
    }
    get name() {
      return this.uri.split("/").at(-1)!;
    }
    get exists() {
      return nodes.get(this.uri) === null;
    }
    create() {
      if (this.exists) return;
      nodes.set(this.uri, null);
    }
    list() {
      const prefix = this.uri + "/";
      return [...nodes]
        .filter(
          ([key]) => key.startsWith(prefix) && !key.slice(prefix.length).includes("/"),
        )
        .map(([key, value]) => (value === null ? new Directory(key) : new File(key)));
    }
    delete() {
      for (const key of [...nodes.keys()])
        if (key === this.uri || key.startsWith(this.uri + "/")) nodes.delete(key);
    }
    async move(destination: Directory) {
      const old = this.uri;
      for (const [key, value] of [...nodes])
        if (key === old || key.startsWith(old + "/"))
          nodes.set(destination.uri + key.slice(old.length), value);
      if (fault === "move") throw Error("move interrupted after partial copy");
      this.delete();
      this.uri = destination.uri;
    }
  }
  class File {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = path(parts);
    }
    get name() {
      return this.uri.split("/").at(-1)!;
    }
    get exists() {
      return nodes.get(this.uri) instanceof Uint8Array;
    }
    get size() {
      return nodes.get(this.uri)?.length ?? 0;
    }
    write(value: string | Uint8Array) {
      if (fault === "metadata" && this.name === "replay.json") throw Error("disk full");
      nodes.set(this.uri, typeof value === "string" ? text.encode(value) : value);
    }
    create() {
      this.write(new Uint8Array());
    }
    async digest() {
      return createHash("sha256").update(nodes.get(this.uri)!).digest("hex");
    }
    async bytes(): Promise<Uint8Array> {
      throw Error("bulk video reads are forbidden");
    }
    open(_mode: string) {
      const file = this;
      return {
        offset: 0,
        close() {},
        async readBytes(length: number) {
          maxRead = Math.max(maxRead, length);
          onRead?.();
          const data = nodes.get(file.uri)!;
          const bytes = data.slice(this.offset, this.offset + length);
          this.offset += bytes.length;
          return bytes;
        },
        async writeBytes(bytes: Uint8Array) {
          maxWrite = Math.max(maxWrite, bytes.length);
          const previous = nodes.get(file.uri)!;
          const next = new Uint8Array(
            Math.max(previous.length, this.offset + bytes.length),
          );
          next.set(previous);
          next.set(bytes, this.offset);
          nodes.set(file.uri, next);
          this.offset += bytes.length;
        },
      };
    }
    async text() {
      return decode.decode(nodes.get(this.uri)!);
    }
    delete() {
      nodes.delete(this.uri);
    }
    async copy(destination: File) {
      destination.write(nodes.get(this.uri)!);
      onCopy?.();
    }
    async move(destination: File) {
      await Promise.resolve();
      nodes.set(destination.uri, nodes.get(this.uri)!);
      this.delete();
      this.uri = destination.uri;
    }
    rename(name: string) {
      if (fault === "commit") throw Error("marker rename failed");
      const next = this.uri.slice(0, this.uri.lastIndexOf("/") + 1) + name;
      nodes.set(next, nodes.get(this.uri)!);
      this.delete();
      this.uri = next;
    }
  }
  const exports: any = {};
  const source = readFileSync(
    new URL("../src/replays/storage.ts", import.meta.url),
    "utf8",
  );
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(compiled, {
    exports,
    require: (name: string) =>
      name === "expo-file-system"
        ? { Directory, File, Paths: { document: "document", cache: "cache" } }
        : repository,
  });
  const repo = exports.replays as ReturnType<typeof repository.createReplayRepository>;
  const analysis = {
    width: 320,
    height: 240,
    duration: 2,
    frames: [{ time: 0, x: null, y: null, trackId: null, confidence: null }],
  };
  nodes.set("source/video", new Uint8Array([1, 2, 3]));
  const input: ReplayInput = { uri: "source/video" };
  const record = (id: string): SavedReplay => ({
    version: 1,
    id,
    createdAt: "2026-11-17T12:00:00Z",
    title: "Archive fixture",
    analysis,
    bytes: 3,
  });
  const adapterExports: any = {};
  const adapterSource = readFileSync(
    new URL("../src/replays/archiveFile.ts", import.meta.url),
    "utf8",
  );
  runInNewContext(
    ts.transpileModule(adapterSource, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    {
      exports: adapterExports,
      Uint8Array,
      TextEncoder,
      TextDecoder,
      require: (name: string) =>
        name === "expo-file-system"
          ? {
              Directory,
              File,
              FileMode: { ReadOnly: "r", WriteOnly: "w" },
              Paths: { document: "document", cache: "cache" },
            }
          : name === "expo-sharing"
            ? {
                async isAvailableAsync() {
                  return true;
                },
                async shareAsync(uri: string) {
                  shared = nodes.get(uri)!.slice();
                },
              }
            : name === "expo-crypto"
              ? {}
              : name === "./archive"
                ? archive
                : {},
    },
  );
  return {
    adapter: adapterExports as typeof archiveFile,
    get shared() {
      return shared;
    },
    get maxRead() {
      return maxRead;
    },
    get maxWrite() {
      return maxWrite;
    },
    repo,
    nodes,
    input,
    record,
    fault(value: string) {
      fault = value;
    },
    onRead(fn: () => void) {
      onRead = fn;
    },
    onCopy(fn: () => void) {
      onCopy = fn;
    },
  };
}
test("native batch keeps imports invisible until commit; reopen, report update and deletion find grouped videos", async () => {
  const f = nativeFixture();
  await f.repo.save("replay-original", f.input, f.record("replay-unused").analysis);
  await f.repo.importBatch(
    ["replay-one", "replay-two"].map((id) => ({ record: f.record(id), input: f.input })),
  );
  assert.equal((await f.repo.list()).length, 3);
  assert.match(await f.repo.open("replay-one"), /batch-.*replay-one\/video.mp4/);
  const report = {
    version: 1 as const,
    pose: null,
    technique: null,
    measurement: { distance: "4", start: 0.1, end: 0.2 },
    kickingFoot: "left" as const,
    showPose: true,
    showLabels: false,
  };
  await f.repo.update("replay-one", report);
  assert.deepEqual(
    JSON.parse(
      JSON.stringify((await f.repo.list()).find((r) => r.id === "replay-one")!.report),
    ),
    report,
  );
  await f.repo.remove("replay-one");
  assert.equal((await f.repo.list()).length, 2);
  assert.equal(f.nodes.get(await f.repo.open("replay-original"))?.length, 3);
});
test("native metadata, partial move and commit failures roll back imported batch and preserve originals", async () => {
  for (const fault of ["metadata", "move", "commit"]) {
    const f = nativeFixture();
    await f.repo.save("replay-original", f.input, f.record("replay-unused").analysis);
    const before = structuredClone([...f.nodes]);
    f.fault(fault);
    await assert.rejects(
      f.repo.importBatch(
        ["replay-one", "replay-two"].map((id) => ({
          record: f.record(id),
          input: f.input,
        })),
      ),
    );
    assert.deepEqual([...f.nodes], before);
    assert.deepEqual(
      Array.from(await f.repo.list(), (r) => r.id),
      ["replay-original"],
    );
  }
});
test("native abort before publication and interrupted unpublished batch never expose partial clips", async () => {
  const f = nativeFixture();
  await f.repo.save("replay-original", f.input, f.record("replay-unused").analysis);
  const abort = new AbortController();
  f.onCopy(() => abort.abort());
  await assert.rejects(
    f.repo.importBatch(
      [{ record: f.record("replay-import"), input: f.input }],
      abort.signal,
    ),
    /canceled/,
  );
  assert.deepEqual(
    Array.from(await f.repo.list(), (r) => r.id),
    ["replay-original"],
  );
  f.nodes.set("document/breakaway-replays/batch-crashed", null);
  f.nodes.set("document/breakaway-replays/batch-crashed/replay-hidden", null);
  f.nodes.set(
    "document/breakaway-replays/batch-crashed/replay-hidden/replay.json",
    new TextEncoder().encode(JSON.stringify(f.record("replay-hidden"))),
  );
  assert.deepEqual(
    Array.from(await f.repo.list(), (r) => r.id),
    ["replay-original"],
  );
  assert.equal(f.nodes.has("document/breakaway-replays/batch-crashed"), false);
});

test("native archive export and preview stream exact bytes with 1 MB transfers and dispose temporary media", async () => {
  const f = nativeFixture();
  const video = new Uint8Array(2 * 1024 * 1024 + 17);
  video.fill(7);
  f.nodes.set("source/video", video);
  const record = { ...f.record("replay-stream"), bytes: video.length };
  await f.adapter.shareArchiveFiles([{ record, uri: "source/video" }]);
  assert.ok(f.shared);
  assert.ok(f.maxRead <= 1024 * 1024);
  assert.ok(f.maxWrite <= 1024 * 1024);
  const hash = async (bytes: Uint8Array) =>
    createHash("sha256").update(bytes).digest("hex");
  const clips = await archive.decodeArchive(f.shared!, hash);
  assert.deepEqual(clips[0].video, video);
  assert.deepEqual(clips[0].record, record);
  f.nodes.set("source/archive", f.shared!);
  const prepared = await f.adapter.prepareArchiveFile({ uri: "source/archive" });
  assert.deepEqual(prepared.records, [record]);
  const inputUri = await prepared.useInputs(async (inputs) => inputs[0].input.uri);
  assert.deepEqual(f.nodes.get(inputUri), video);
  prepared.dispose();
  assert.equal(f.nodes.has(inputUri), false);
  assert.equal(
    [...f.nodes.keys()].some((p) => p.includes("breakaway-replays-")),
    false,
  );
});
test("native corrupt archive preview and mid-stream abort remove every temporary video", async () => {
  const f = nativeFixture();
  const hash = async (bytes: Uint8Array) =>
    createHash("sha256").update(bytes).digest("hex");
  const bytes = await archive.encodeArchive(
    [{ record: f.record("replay-corrupt"), video: new Uint8Array([1, 2, 3]) }],
    hash,
  );
  bytes[bytes.length - 1] ^= 1;
  f.nodes.set("source/archive", bytes);
  await assert.rejects(
    f.adapter.prepareArchiveFile({ uri: "source/archive" }),
    /verification failed/,
  );
  assert.equal(
    [...f.nodes.keys()].some((p) => p.includes("breakaway-preview-")),
    false,
  );
  const abort = new AbortController();
  f.onRead(() => abort.abort());
  await assert.rejects(
    f.adapter.shareArchiveFiles(
      [{ record: f.record("replay-corrupt"), uri: "source/video" }],
      abort.signal,
    ),
    /canceled/,
  );
  assert.equal(f.shared, null);
});
