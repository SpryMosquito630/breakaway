/** Staff authoring contract. Deliberately separate from player custom drills and runtime catalogs. */
export type StaffStage = {
  stage: 1 | 2 | 3;
  label: string;
  target: string;
  cue: string;
  steps: string[];
  tip: string;
};
export type StaffDrill = {
  id: string;
  name: string;
  setup: {
    space: "Small space" | "Open space";
    equipment: string[];
    instructions: string;
  };
  stages: StaffStage[];
  mediaIds: string[];
};
export type StaffMedia = {
  id: string;
  file: string;
  kind: "image" | "video";
  sha256: string;
  sourceUrl: string;
  creator: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  evidenceUrl: string;
  reviewedBy: string;
  reviewedAt: string;
  rightsNotes: string;
};
export type StaffContent = {
  schemaVersion: 1;
  id: string;
  revision: number;
  status: "draft" | "review-ready";
  author: string;
  changeNote: string;
  updatedAt: string;
  programs: {
    id: string;
    name: string;
    description: string;
    weeks: {
      title: string;
      goal: string;
      rule: string;
      drills: { drillId: string; stage: 1 | 2 | 3 }[];
    }[];
  }[];
  drills: StaffDrill[];
  media: StaffMedia[];
};
export type ContentIssue = { path: string; message: string };
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const slug = /^[a-z][a-z0-9-]{0,79}$/;
export function validateStaffContent(value: unknown): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const issue = (path: string, message: string) => {
    if (issues.length < 150) issues.push({ path, message });
  };
  const text = (v: unknown, p: string, max = 1000) => {
    if (typeof v !== "string" || !v.trim() || v.length > max)
      issue(p, `Enter non-empty text (up to ${max} characters).`);
  };
  const record = (
    v: unknown,
    p: string,
    keys: string[],
  ): v is Record<string, unknown> => {
    if (!obj(v)) {
      issue(p, "Expected an object.");
      return false;
    }
    for (const k of Object.keys(v))
      if (!keys.includes(k)) issue(`${p}.${k}`, "Unknown field.");
    return true;
  };
  const list = (v: unknown, p: string, min: number, max: number): unknown[] => {
    if (!Array.isArray(v) || v.length < min || v.length > max) {
      issue(p, `Expected ${min}–${max} entries.`);
      return [];
    }
    return v;
  };
  const id = (v: unknown, p: string) => {
    if (typeof v !== "string" || !slug.test(v))
      issue(p, "Use a lowercase ID with letters, numbers and hyphens.");
  };
  const url = (v: unknown, p: string) => {
    try {
      if (typeof v !== "string" || v.length > 2000) throw Error();
      const u = new URL(v);
      if (u.protocol !== "https:" || !u.hostname || u.username || u.password)
        throw Error();
    } catch {
      issue(p, "Enter an HTTPS evidence URL without credentials.");
    }
  };
  const date = (v: unknown, p: string) => {
    if (
      typeof v !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) ||
      !Number.isFinite(Date.parse(v)) ||
      new Date(v).toISOString() !== v
    )
      issue(p, "Enter a valid UTC ISO timestamp.");
  };
  if (
    !record(value, "$", [
      "schemaVersion",
      "id",
      "revision",
      "status",
      "author",
      "changeNote",
      "updatedAt",
      "programs",
      "drills",
      "media",
    ])
  )
    return issues;
  if (value.schemaVersion !== 1)
    issue("schemaVersion", "Only schema version 1 is supported.");
  id(value.id, "id");
  text(value.author, "author", 120);
  text(value.changeNote, "changeNote");
  date(value.updatedAt, "updatedAt");
  if (
    !Number.isSafeInteger(value.revision) ||
    (value.revision as number) < 1 ||
    (value.revision as number) > 999999
  )
    issue("revision", "Revision must be an integer from 1 to 999999.");
  if (!["draft", "review-ready"].includes(value.status as string))
    issue("status", "Choose draft or review-ready.");
  const seen = (items: unknown[], p: string) => {
    const ids = new Set<string>();
    items.forEach((v, i) => {
      if (obj(v)) {
        id(v.id, `${p}[${i}].id`);
        if (typeof v.id === "string") {
          if (ids.has(v.id)) issue(`${p}[${i}].id`, "Duplicate ID.");
          ids.add(v.id);
        }
      }
    });
    return ids;
  };
  const drills = list(value.drills, "drills", 1, 100);
  const media = list(value.media, "media", 0, 100);
  const programs = list(value.programs, "programs", 1, 20);
  const drillIds = seen(drills, "drills");
  const mediaIds = seen(media, "media");
  seen(programs, "programs");
  drills.forEach((d, i) => {
    const p = `drills[${i}]`;
    if (!record(d, p, ["id", "name", "setup", "stages", "mediaIds"])) return;
    text(d.name, `${p}.name`, 120);
    if (record(d.setup, `${p}.setup`, ["space", "equipment", "instructions"])) {
      if (!["Small space", "Open space"].includes(d.setup.space as string))
        issue(`${p}.setup.space`, "Choose Small space or Open space.");
      const gear = list(d.setup.equipment, `${p}.setup.equipment`, 0, 8);
      gear.forEach((g, j) => {
        if (!["ball", "markers", "wall", "partner", "goal"].includes(g as string))
          issue(`${p}.setup.equipment[${j}]`, "Unknown equipment.");
      });
      if (!gear.includes("ball"))
        issue(`${p}.setup.equipment`, "Include the ball in the setup.");
      if (new Set(gear).size !== gear.length)
        issue(`${p}.setup.equipment`, "Duplicate equipment.");
      text(d.setup.instructions, `${p}.setup.instructions`);
    }
    const stages = list(d.stages, `${p}.stages`, 3, 3);
    const levels = new Set<unknown>();
    stages.forEach((s, j) => {
      const sp = `${p}.stages[${j}]`;
      if (!record(s, sp, ["stage", "label", "target", "cue", "steps", "tip"])) return;
      if (![1, 2, 3].includes(s.stage as number) || levels.has(s.stage))
        issue(`${sp}.stage`, "Provide stages 1, 2 and 3 exactly once.");
      levels.add(s.stage);
      for (const k of ["label", "target", "cue", "tip"]) text(s[k], `${sp}.${k}`);
      list(s.steps, `${sp}.steps`, 1, 12).forEach((step, k) =>
        text(step, `${sp}.steps[${k}]`),
      );
    });
    const refs = list(d.mediaIds, `${p}.mediaIds`, 0, 8);
    refs.forEach((m, j) => {
      if (!mediaIds.has(m as string))
        issue(`${p}.mediaIds[${j}]`, "Media reference does not exist.");
    });
    if (new Set(refs).size !== refs.length)
      issue(`${p}.mediaIds`, "Duplicate media reference.");
  });
  programs.forEach((program, i) => {
    const p = `programs[${i}]`;
    if (!record(program, p, ["id", "name", "description", "weeks"])) return;
    text(program.name, `${p}.name`, 120);
    text(program.description, `${p}.description`);
    list(program.weeks, `${p}.weeks`, 1, 12).forEach((week, j) => {
      const wp = `${p}.weeks[${j}]`;
      if (!record(week, wp, ["title", "goal", "rule", "drills"])) return;
      for (const k of ["title", "goal", "rule"]) text(week[k], `${wp}.${k}`);
      const used = new Set();
      list(week.drills, `${wp}.drills`, 1, 8).forEach((ref, k) => {
        const rp = `${wp}.drills[${k}]`;
        if (!record(ref, rp, ["drillId", "stage"])) return;
        if (!drillIds.has(ref.drillId as string))
          issue(`${rp}.drillId`, "Drill reference does not exist.");
        if (used.has(ref.drillId))
          issue(`${rp}.drillId`, "Duplicate drill within a week.");
        used.add(ref.drillId);
        if (![1, 2, 3].includes(ref.stage as number))
          issue(`${rp}.stage`, "Choose stage 1, 2 or 3.");
      });
    });
  });
  media.forEach((m, i) => {
    const p = `media[${i}]`;
    if (
      !record(m, p, [
        "id",
        "file",
        "kind",
        "sha256",
        "sourceUrl",
        "creator",
        "license",
        "licenseUrl",
        "attribution",
        "evidenceUrl",
        "reviewedBy",
        "reviewedAt",
        "rightsNotes",
      ])
    )
      return;
    if (
      typeof m.file !== "string" ||
      !/^assets\/[a-zA-Z0-9_./-]+\.(webp|png|jpg|jpeg|mp4)$/.test(m.file) ||
      m.file.split("/").some((x) => !x || x === "." || x === "..")
    )
      issue(`${p}.file`, "Use a repository assets/ image or MP4 path without traversal.");
    if (!["image", "video"].includes(m.kind as string))
      issue(`${p}.kind`, "Choose image or video.");
    if (typeof m.file === "string" && (m.kind === "video") !== m.file.endsWith(".mp4"))
      issue(`${p}.kind`, "Media kind must match the file extension.");
    if (typeof m.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(m.sha256))
      issue(`${p}.sha256`, "Record the file SHA-256.");
    for (const k of ["sourceUrl", "licenseUrl", "evidenceUrl"]) url(m[k], `${p}.${k}`);
    for (const k of ["creator", "license", "attribution", "reviewedBy", "rightsNotes"])
      text(m[k], `${p}.${k}`);
    date(m.reviewedAt, `${p}.reviewedAt`);
  });
  return issues;
}
export function parseStaffContent(text: string): StaffContent {
  if (new TextEncoder().encode(text).byteLength > 1024 * 1024)
    throw new Error("Content exceeds the 1 MiB limit.");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON.");
  }
  const issues = validateStaffContent(value);
  if (issues.length)
    throw new Error(issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
  return value as StaffContent;
}
