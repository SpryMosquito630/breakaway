import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { unzipSync, strFromU8 } from "fflate";
import {
  createProgramPackage,
  MAX_PACKAGE_MEDIA_BYTES,
} from "../src/offline/packageBuilder";
import { readBoundedResponse } from "../src/offline/packageRead";
import { trainingPrograms } from "../src/domain/trainingProgram";
import ledger from "../src/offline/asset-ledger.json";
const require = createRequire(import.meta.url);
for (const extension of [".webp", ".jpg", ".png", ".mp4"])
  require.extensions[extension] = (module, filename) => {
    module.exports = filename;
  };
const loadContent = async () =>
  (await import("../src/offline/packageContent")).packageContent;
const hash = async (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const read = async (asset: { file: string }) =>
  new Uint8Array(readFileSync(new URL(`../${asset.file}`, import.meta.url)));
test("all five actual ZIPs roundtrip every authored stage, attribution and exact media checksum", async () => {
  const contentFor = await loadContent();
  const seen = new Set<string>();
  for (const program of trainingPrograms) {
    const content = contentFor(program.id);
    const progress: number[] = [];
    const archive = await createProgramPackage(content, {
      sha256: hash,
      readAsset: read,
      onProgress: (p) => {
        if (p.phase === "media") progress.push(p.completed);
      },
    });
    assert.equal(archive.bytes[0], 0x50);
    assert.equal(archive.bytes[1], 0x4b);
    const files = unzipSync(archive.bytes);
    const manifest = JSON.parse(strFromU8(files["manifest.json"]));
    assert.equal(manifest.programId, program.id);
    assert.equal(Object.keys(files).length, manifest.files.length + 1);
    for (const file of manifest.files) {
      assert.equal(files[file.file].length, file.bytes);
      assert.equal(await hash(files[file.file]), file.sha256);
    }
    const restored = JSON.parse(strFromU8(files["program.json"]));
    assert.deepEqual(restored, content);
    assert.equal(restored.program.weeks.length, 4);
    for (const drill of content.drills) {
      seen.add(drill.id);
      assert.ok(files[drill.photo.file]);
      assert.ok(drill.variants?.length === 3, drill.id);
      assert.ok(
        strFromU8(files["ATTRIBUTION.txt"]).includes(drill.photo.attribution.credit),
      );
      if (drill.video) {
        assert.ok(files[drill.video.file]);
        assert.ok(drill.video.attribution.license);
        assert.ok(drill.video.attribution.changes);
      } else assert.ok(manifest.missingVideoIds.includes(drill.id));
      for (const stage of drill.variants ?? [])
        assert.ok(stage.steps.length && stage.target);
    }
    assert.equal(
      progress.at(-1),
      content.assets.reduce((n, asset) => n + asset.bytes, 0),
    );
    assert.ok(progress.every((n, i) => i === 0 || n >= progress[i - 1]));
    const html = strFromU8(files["index.html"]);
    assert.ok(html.includes("connect-src 'none'"));
    assert.ok(
      !html.includes("__name"),
      "embedded player must not capture transpiler helpers",
    );
    assert.ok(!/\bfetch\(|XMLHttpRequest|https?:[^\s]*["']\s*(?:src|href)/.test(html));
  }
  assert.equal(seen.size, 24);
});
test("cancel, byte mismatch, checksum mismatch, path abuse and media limits never produce a package", async () => {
  const content = (await loadContent())("midfielder-4-week");
  const cancelled = new AbortController();
  cancelled.abort();
  await assert.rejects(
    createProgramPackage(content, {
      sha256: hash,
      readAsset: read,
      signal: cancelled.signal,
    }),
    { name: "AbortError" },
  );
  const midway = new AbortController();
  let reads = 0;
  await assert.rejects(
    createProgramPackage(content, {
      sha256: hash,
      readAsset: async (asset) => {
        reads++;
        midway.abort();
        return read(asset);
      },
      signal: midway.signal,
    }),
    { name: "AbortError" },
  );
  assert.equal(reads, 1);
  await assert.rejects(
    createProgramPackage(content, {
      sha256: hash,
      readAsset: async () => new Uint8Array(1),
    }),
    /verification/,
  );
  await assert.rejects(
    createProgramPackage(content, { sha256: async () => "invalid", readAsset: read }),
    /verification/,
  );
  await assert.rejects(
    createProgramPackage(
      {
        ...content,
        assets: [{ ...content.assets[0], bytes: MAX_PACKAGE_MEDIA_BYTES + 1 }],
      },
      { sha256: hash, readAsset: read },
    ),
    /32 MB/,
  );
  await assert.rejects(
    createProgramPackage(
      { ...content, assets: [{ ...content.assets[0], file: "assets/../escape" }] },
      { sha256: hash, readAsset: read },
    ),
    /paths/,
  );
});
test("browser reads reject oversized/incomplete streams, wrong headers, HTTP errors and cancellation", async () => {
  assert.deepEqual(
    await readBoundedResponse(new Response(new Uint8Array([1, 2, 3])), 3),
    new Uint8Array([1, 2, 3]),
  );
  await assert.rejects(
    readBoundedResponse(new Response(new Uint8Array(4)), 3),
    /exceeded/,
  );
  await assert.rejects(
    readBoundedResponse(new Response(new Uint8Array(2)), 3),
    /incomplete/,
  );
  await assert.rejects(
    readBoundedResponse(
      new Response(new Uint8Array(3), { headers: { "content-length": "999" } }),
      3,
    ),
    /wrong size/,
  );
  await assert.rejects(
    readBoundedResponse(new Response(null, { status: 404 }), 3),
    /could not/,
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    readBoundedResponse(new Response(new Uint8Array(3)), 3, controller.signal),
    { name: "AbortError" },
  );
});

test("every reviewed ledger file has one static Metro asset reference", () => {
  const registry = readFileSync(
    new URL("../src/offline/packageAssets.ts", import.meta.url),
    "utf8",
  );
  const paths = [...registry.matchAll(/require\("\.\.\/\.\.\/(assets\/[^"\n]+)"\)/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(paths.sort(), ledger.assets.map((asset) => asset.file).sort());
});
