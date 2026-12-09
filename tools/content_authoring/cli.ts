#!/usr/bin/env -S npx tsx
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  realpathSync,
  statSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import { resolve, join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { drills } from "../../src/data/drills";
import { trainingPrograms } from "../../src/domain/trainingProgram";
import { parseStaffContent, type StaffContent } from "../../src/domain/staffContent";
import { renderContentPreview } from "./preview";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const work = join(root, "tools/content_authoring/work");
const digest = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const serialize = (v: unknown) => JSON.stringify(v, null, 2) + "\n";
function name(value: string | undefined) {
  if (!value || !/^[a-z][a-z0-9-]{0,79}$/.test(value))
    throw Error(
      "Use a lowercase name (letters, numbers, hyphens; at most 80 characters).",
    );
  return value;
}
function location(folder: string, file: string) {
  const dir = join(work, folder);
  mkdirSync(dir, { recursive: true });
  if (realpathSync(dir) !== dir)
    throw Error("Workspace directories must not be symbolic links.");
  return join(dir, file);
}
function boundedRead(file: string) {
  if (!statSync(file).isFile() || statSync(file).size > 1024 * 1024)
    throw Error("Expected a file of at most 1 MiB.");
  return readFileSync(file, "utf8");
}
function load(id: string) {
  const file = location("drafts", `${id}.json`);
  if (realpathSync(file) !== file) throw Error("Draft must not be a symbolic link.");
  return parseStaffContent(boundedRead(file));
}
function verifyMedia(content: StaffContent) {
  for (const media of content.media) {
    const path = resolve(root, media.file);
    const actual = realpathSync(path);
    if (
      !actual.startsWith(join(root, "assets") + "/") ||
      actual !== path ||
      !statSync(actual).isFile() ||
      statSync(actual).size > 100 * 1024 * 1024
    )
      throw Error(
        `${media.id}: media must be a regular repository asset under 100 MiB, without symbolic links.`,
      );
    if (digest(readFileSync(actual)) !== media.sha256)
      throw Error(`${media.id}: asset SHA-256 does not match.`);
  }
}
function save(content: StaffContent, mustBeNew = false) {
  parseStaffContent(serialize(content));
  const text = serialize(content);
  const audit = location(
    "revisions",
    `${content.id}-r${content.revision}-${digest(text).slice(0, 12)}.json`,
  );
  writeFileSync(audit, text, { flag: "wx" });
  const file = location("drafts", `${content.id}.json`);
  try {
    if (mustBeNew) writeFileSync(file, text, { flag: "wx" });
    else {
      const pending = `${file}.${process.pid}-${Date.now()}.pending`;
      try {
        writeFileSync(pending, text, { flag: "wx" });
        renameSync(pending, file);
      } finally {
        try {
          unlinkSync(pending);
        } catch {}
      }
    }
  } catch (e) {
    throw Error(
      `Draft could not be saved; audit snapshot retained at ${audit}. ${String(e)}`,
    );
  }
  return file;
}
export function seedContent(id: string, author: string): StaffContent {
  const p = trainingPrograms[0];
  const needed = new Set(p.weeks.flatMap((w) => [...w.ids]));
  return {
    schemaVersion: 1,
    id,
    revision: 1,
    status: "draft",
    author,
    changeNote:
      "Seeded from the existing authored midfielder path; media intentionally unassigned.",
    updatedAt: new Date().toISOString(),
    programs: [
      {
        id: p.id,
        name: p.name,
        description: p.description,
        weeks: p.weeks.map((w) => ({
          title: w.title,
          goal: w.goal,
          rule: w.rule,
          drills: w.ids.map((drillId) => ({ drillId, stage: 1 })),
        })),
      },
    ],
    drills: drills
      .filter((d) => needed.has(d.id))
      .map((d) => ({
        id: d.id,
        name: d.name,
        setup: {
          space: d.space as "Small space" | "Open space",
          equipment: ["ball", ...d.gear],
          instructions: d.steps[0],
        },
        stages: (d.variants ?? []).map((s) => ({
          stage: s.difficulty,
          label: s.label,
          target: s.target,
          cue: s.cue,
          steps: s.steps,
          tip: s.tip,
        })),
        mediaIds: [],
      })),
    media: [],
  };
}
function edit(content: StaffContent, pointer: string, value: unknown) {
  const parts = pointer
    .split("/")
    .slice(1)
    .map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"));
  if (
    !pointer.startsWith("/") ||
    !parts.length ||
    ["schemaVersion", "id", "revision", "updatedAt", "author", "changeNote"].includes(
      parts[0],
    ) ||
    parts.some((p) => ["__proto__", "prototype", "constructor"].includes(p))
  )
    throw Error(
      "Edit a content field using a JSON pointer; identity and audit fields are managed by the tool.",
    );
  let target: any = content;
  for (const part of parts.slice(0, -1)) {
    if (!target || typeof target !== "object" || !Object.hasOwn(target, part))
      throw Error("JSON pointer does not exist.");
    target = target[part];
  }
  const key = parts.at(-1)!;
  if (!target || typeof target !== "object" || !Object.hasOwn(target, key))
    throw Error(
      "JSON pointer does not exist. Replace an array to add or remove entries.",
    );
  target[key] = value;
}
export function readBundle(text: string): StaffContent {
  let envelope: any;
  try {
    envelope = JSON.parse(text);
  } catch {
    throw Error("Invalid bundle JSON.");
  }
  if (
    !envelope ||
    typeof envelope !== "object" ||
    Object.keys(envelope).sort().join(",") !==
      "content,contentSha256,exportedAt,format" ||
    envelope.format !== "breakaway-staff-content-v1" ||
    typeof envelope.exportedAt !== "string" ||
    !Number.isFinite(Date.parse(envelope.exportedAt))
  )
    throw Error("Unsupported export envelope.");
  const content = parseStaffContent(serialize(envelope.content));
  if (digest(serialize(content)) !== envelope.contentSha256)
    throw Error("Bundle digest mismatch.");
  if (content.status !== "review-ready")
    throw Error("Only review-ready bundles can be imported.");
  return content;
}
export function run(args: string[]) {
  const [command, rawId, ...rest] = args;
  if (!command || command === "help") {
    console.log(
      "Staff content authoring (local only)\ninit <name> <author>\nset <name> <JSON-pointer> <JSON-value> <change-note>\nvalidate <name>\npreview <name>\nexport <name>\nimport <export-filename> <new-name> <author>\nAll files stay in tools/content_authoring/work/. Export does not publish to the app.",
    );
    return;
  }
  if (command === "import") {
    if (!rawId || !/^[a-z][a-z0-9-]*-r[0-9]+-[a-f0-9]{12}\.json$/.test(rawId))
      throw Error("Supply an export filename from work/exports (not a path).");
    const content = readBundle(boundedRead(location("exports", rawId)));
    verifyMedia(content);
    const importedId = name(rest[0]);
    if (!rest[1]) throw Error("Supply the importing staff author.");
    const origin = `${content.id} revision ${content.revision}`;
    Object.assign(content, {
      id: importedId,
      revision: 1,
      status: "draft",
      author: rest[1],
      updatedAt: new Date().toISOString(),
      changeNote: `Imported ${origin}; source bundle ${rawId}.`,
    });
    console.log(save(content, true));
    return;
  }
  const id = name(rawId);
  if (command === "init") {
    if (!rest[0]) throw Error("Supply the staff author.");
    console.log(save(seedContent(id, rest[0]), true));
    return;
  }
  const content = load(id);
  if (command === "set") {
    if (!rest[0] || !rest[1] || !rest[2]?.trim())
      throw Error("Supply JSON pointer, JSON value, and change note.");
    let value: unknown;
    try {
      value = JSON.parse(rest[1]);
    } catch {
      throw Error("Edit value must be valid JSON (quote strings).");
    }
    edit(content, rest[0], value);
    content.revision++;
    content.changeNote = rest[2];
    content.updatedAt = new Date().toISOString();
    console.log(save(content));
    return;
  }
  verifyMedia(content);
  if (command === "validate") {
    console.log(
      `Valid: ${id} revision ${content.revision}; ${content.programs.length} programs, ${content.drills.length} drills, ${content.media.length} verified media files. Rights evidence is a staff assertion, not automated legal clearance.`,
    );
    return;
  }
  if (command === "preview") {
    const file = location("previews", `${id}-r${content.revision}.html`);
    writeFileSync(file, renderContentPreview(content));
    console.log(file);
    return;
  }
  if (command === "export") {
    if (content.status !== "review-ready")
      throw Error('Set /status to "review-ready" after editorial review before export.');
    const sha = digest(serialize(content));
    const file = location(
      "exports",
      `${id}-r${content.revision}-${sha.slice(0, 12)}.json`,
    );
    writeFileSync(
      file,
      serialize({
        format: "breakaway-staff-content-v1",
        exportedAt: new Date().toISOString(),
        contentSha256: sha,
        content,
      }),
      { flag: "wx" },
    );
    console.log(file);
    return;
  }
  throw Error("Unknown command. Run help.");
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    run(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
