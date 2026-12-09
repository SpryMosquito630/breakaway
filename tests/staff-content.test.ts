import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import {
  parseStaffContent,
  validateStaffContent,
  type StaffMedia,
} from "../src/domain/staffContent";
import { seedContent, readBundle } from "../tools/content_authoring/cli";
import { renderContentPreview } from "../tools/content_authoring/preview";
const valid = () => seedContent("staff-test", "Content reviewer");
const errors = (mutate: (c: ReturnType<typeof valid>) => void) => {
  const c = valid();
  mutate(c);
  return validateStaffContent(c)
    .map((i) => `${i.path}: ${i.message}`)
    .join("\n");
};
test("authored seed resolves actual weeks, drill setup and three stages", () => {
  assert.deepEqual(validateStaffContent(valid()), []);
  assert.equal(valid().programs[0].weeks.length, 4);
  assert.ok(valid().drills.every((d) => d.stages.length === 3));
});
test("rejects missing/cross references, duplicate weeks drills and invalid stages", () => {
  assert.match(
    errors((c) => (c.programs[0].weeks[0].drills[0].drillId = "missing")),
    /does not exist/,
  );
  assert.match(
    errors((c) => (c.drills[0].stages[1].stage = 1)),
    /exactly once/,
  );
  assert.match(
    errors((c) => ((c.programs[0].weeks[0].drills[0] as any).stage = 4)),
    /Choose stage/,
  );
  assert.match(
    errors((c) => c.programs[0].weeks[0].drills.push(c.programs[0].weeks[0].drills[0])),
    /Duplicate drill/,
  );
  assert.match(
    errors((c) => (c.drills[0].setup.equipment = [])),
    /Include the ball/,
  );
  assert.match(
    errors((c) => (c.drills[0].setup.instructions = "")),
    /setup.instructions/,
  );
  assert.match(
    errors((c) => (c.drills[0].mediaIds = ["unknown"])),
    /Media reference/,
  );
});
const media: StaffMedia = {
  id: "licensed-reference",
  file: "assets/drill-photos/example.webp",
  kind: "image",
  sha256: "a".repeat(64),
  sourceUrl: "https://example.com/source",
  creator: "Named creator",
  license: "Example rights record",
  licenseUrl: "https://example.com/license",
  attribution: "Named creator, source, license",
  evidenceUrl: "https://example.com/evidence",
  reviewedBy: "Staff reviewer",
  reviewedAt: "2026-11-17T12:00:00.000Z",
  rightsNotes: "Fixture only; not asserted as real licensed media.",
};
test("requires media source, license, evidence, hash, attribution and bounded asset paths", () => {
  const c = valid();
  c.media = [{ ...media }];
  c.drills[0].mediaIds = [media.id];
  assert.deepEqual(validateStaffContent(c), []);
  for (const key of [
    "sourceUrl",
    "licenseUrl",
    "evidenceUrl",
    "creator",
    "license",
    "attribution",
    "reviewedBy",
    "rightsNotes",
    "sha256",
    "reviewedAt",
  ] as const) {
    const bad = structuredClone(c);
    bad.media[0][key] = "";
    assert.ok(
      validateStaffContent(bad).some((i) => i.path.endsWith(key)),
      key,
    );
  }
  for (const file of [
    "../private.mp4",
    "assets/../private.mp4",
    "assets//image.jpg",
    "assets/./image.jpg",
    "https://example.com/image.jpg",
  ]) {
    const bad = structuredClone(c);
    bad.media[0].file = file;
    assert.ok(
      validateStaffContent(bad).some((i) => i.path.endsWith(".file")),
      file,
    );
  }
  const bad = structuredClone(c);
  bad.media[0].sourceUrl = "javascript:alert(1)";
  assert.ok(validateStaffContent(bad).length);
});
test("parsing rejects malformed, overlarge, unknown schema and invalid UTC dates", () => {
  assert.throws(() => parseStaffContent("{"), /Invalid JSON/);
  assert.throws(() => parseStaffContent(" ".repeat(1024 * 1024 + 1)), /1 MiB/);
  assert.match(
    errors((c) => ((c as any).schemaVersion = 2)),
    /schema version/,
  );
  assert.match(
    errors((c) => ((c as any).unexpected = true)),
    /Unknown field/,
  );
  assert.match(
    errors((c) => (c.updatedAt = "2026-02-30T00:00:00.000Z")),
    /valid UTC/,
  );
});
test("preview renders actual selected stage and escapes authored text", () => {
  const c = valid();
  c.programs[0].weeks[0].drills[0].stage = 3;
  c.programs[0].name = "<script>alert(1)</script>";
  const html = renderContentPreview(c);
  assert.ok(html.includes("Stage 3: Harder"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("No media assigned"));
  assert.ok(html.includes(c.drills[0].setup.instructions));
});
test("bundle validates schema and hash independently of import", () => {
  const c = valid();
  c.status = "review-ready";
  const contentSha256 = createHash("sha256")
    .update(JSON.stringify(c, null, 2) + "\n")
    .digest("hex");
  const bundle = {
    format: "breakaway-staff-content-v1",
    exportedAt: new Date().toISOString(),
    contentSha256,
    content: c,
  };
  assert.equal(readBundle(JSON.stringify(bundle)).id, c.id);
  bundle.content.author = "Tampered";
  assert.throws(() => readBundle(JSON.stringify(bundle)), /digest mismatch/);
});
test("actual CLI workflow edits, previews, exports and reimports a versioned staff package", () => {
  const id = `qa-${Date.now()}`;
  const imported = `${id}-imported`;
  const work = resolve("tools/content_authoring/work");
  const cli = (...args: string[]) => {
    const r = spawnSync(
      process.execPath,
      ["--import", "tsx", "tools/content_authoring/cli.ts", ...args],
      { encoding: "utf8" },
    );
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const fail = (...args: string[]) => {
    const r = spawnSync(
      process.execPath,
      ["--import", "tsx", "tools/content_authoring/cli.ts", ...args],
      { encoding: "utf8" },
    );
    assert.notEqual(r.status, 0);
    return r.stderr;
  };
  try {
    cli("init", id, "QA staff");
    assert.match(fail("export", id), /review-ready/);
    cli(
      "set",
      id,
      "/programs/0/weeks/0/title",
      '"Reviewed control"',
      "Review first week",
    );
    cli("validate", id);
    const preview = cli("preview", id);
    assert.match(readFileSync(preview, "utf8"), /Reviewed control/);
    assert.match(
      fail("set", id, "/__proto__/polluted", "true", "No"),
      /identity and audit/,
    );
    cli("set", id, "/status", '"review-ready"', "Ready for local editorial review");
    const exported = cli("export", id);
    const filename = exported.split("/").at(-1)!;
    cli("import", filename, imported, "Import reviewer");
    const restored = parseStaffContent(
      readFileSync(resolve(work, "drafts", `${imported}.json`), "utf8"),
    );
    assert.equal(restored.status, "draft");
    assert.equal(restored.revision, 1);
    assert.equal(restored.programs[0].weeks[0].title, "Reviewed control");
    assert.match(restored.changeNote, /Imported/);
    const bundle = JSON.parse(readFileSync(exported, "utf8"));
    bundle.content.programs[0].name = "Tampered";
    const tampered = filename.replace(/-[a-f0-9]{12}\.json$/, "-000000000000.json");
    writeFileSync(resolve(work, "exports", tampered), JSON.stringify(bundle));
    assert.match(fail("import", tampered, `${id}-bad`, "Reviewer"), /digest mismatch/);
    assert.match(
      fail("import", "../../private.json", imported, "Reviewer"),
      /not a path/,
    );
    // Structurally valid evidence must still resolve to actual bytes before preview/export.
    const draftPath = resolve(work, "drafts", `${id}.json`);
    const c = parseStaffContent(readFileSync(draftPath, "utf8"));
    c.media = [media];
    writeFileSync(draftPath, JSON.stringify(c));
    assert.ok(fail("validate", id).length);
  } finally {
    for (const folder of ["drafts", "revisions", "previews", "exports"]) {
      const dir = resolve(work, folder);
      try {
        for (const f of readdirSync(dir))
          if (f.startsWith(id)) unlinkSync(resolve(dir, f));
      } catch {}
    }
  }
});
