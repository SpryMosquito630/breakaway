import { allowed, type AppData, type Drill } from "../domain/model";
import {
  assessmentProtocols,
  isAssessmentSkill,
  validAssessmentValue,
  type SkillAssessment,
} from "../domain/assessments";
import { progressReport } from "../domain/progressReport";
import { profileForToday, trainingPlanToday } from "../domain/training";
import { setTodayMinutes, sessionMinutesToday } from "../domain/sessionTime";

const MAX_FILE = 128 * 1024;
type Session = {
  date: string;
  seconds: number;
  done: number;
  total: number;
  completed: boolean;
};
export type ProgressShare = {
  format: "breakaway-progress-share";
  version: 1;
  id: string;
  label: string;
  createdAt: string;
  permission: "view-this-snapshot";
  sessions?: Session[];
  tests?: SkillAssessment[];
  plan?: { ids: string[]; minutes: number };
};
export type SessionAssignment = {
  format: "breakaway-session";
  version: 1;
  id: string;
  createdAt: string;
  from: string;
  title: string;
  ids: string[];
  minutes: 10 | 15 | 20 | 30;
  note: string;
};
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const date = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
const id = (v: unknown) => typeof v === "string" && /^[a-z0-9-]{1,100}$/.test(v);
function parse(raw: string) {
  if (raw.length > MAX_FILE) throw Error("Choose a Coach exchange file under 128 KB.");
  try {
    const v: unknown = JSON.parse(raw);
    if (object(v)) return v;
  } catch {}
  throw Error("This exchange file could not be read.");
}
export function readProgressShare(raw: string): ProgressShare {
  const v = parse(raw);
  if (
    v.format !== "breakaway-progress-share" ||
    v.version !== 1 ||
    !id(v.id) ||
    !text(v.label, 48) ||
    !date(v.createdAt) ||
    v.permission !== "view-this-snapshot"
  )
    throw Error("Choose a Breakaway progress-sharing file, version 1.");
  const result: ProgressShare = {
    format: "breakaway-progress-share",
    version: 1,
    id: v.id as string,
    label: (v.label as string).trim(),
    createdAt: v.createdAt,
    permission: "view-this-snapshot",
  };
  if (v.sessions !== undefined) {
    if (
      !Array.isArray(v.sessions) ||
      v.sessions.length > 20 ||
      !v.sessions.every(
        (h) =>
          object(h) &&
          date(h.date) &&
          Date.parse(h.date) <= Date.parse(v.createdAt as string) &&
          typeof h.seconds === "number" &&
          Number.isFinite(h.seconds) &&
          h.seconds > 0 &&
          h.seconds <= 86400 &&
          Number.isInteger(h.done) &&
          Number.isInteger(h.total) &&
          Number(h.total) > 0 &&
          Number(h.total) <= 1000 &&
          Number(h.done) >= 0 &&
          Number(h.done) <= Number(h.total) &&
          typeof h.completed === "boolean" &&
          (!h.completed || h.done === h.total),
      )
    )
      throw Error("The shared session history is invalid.");
    result.sessions = v.sessions.map((h) => ({
      date: h.date,
      seconds: h.seconds,
      done: h.done,
      total: h.total,
      completed: h.completed,
    }));
  }
  if (v.tests !== undefined) {
    if (
      !Array.isArray(v.tests) ||
      v.tests.length > 12 ||
      !v.tests.every(
        (t) =>
          object(t) &&
          id(t.id) &&
          date(t.date) &&
          Date.parse(t.date) <= Date.parse(v.createdAt as string) &&
          t.protocolVersion === 1 &&
          isAssessmentSkill(t.skill) &&
          typeof t.value === "number" &&
          validAssessmentValue(t.skill, t.value),
      )
    )
      throw Error("The shared test results are invalid.");
    result.tests = v.tests.map((t) => ({
      id: t.id,
      date: t.date,
      skill: t.skill,
      protocolVersion: 1,
      value: t.value,
    }));
  }
  if (v.plan !== undefined) {
    if (
      !object(v.plan) ||
      !Array.isArray(v.plan.ids) ||
      v.plan.ids.length > 8 ||
      !v.plan.ids.every(id) ||
      new Set(v.plan.ids).size !== v.plan.ids.length ||
      typeof v.plan.minutes !== "number" ||
      ![10, 15, 20, 30].includes(v.plan.minutes)
    )
      throw Error("The shared plan is invalid.");
    result.plan = { ids: [...v.plan.ids] as string[], minutes: Number(v.plan.minutes) };
  }
  if (
    result.sessions === undefined &&
    result.tests === undefined &&
    result.plan === undefined
  )
    throw Error("Choose at least one type of progress to share.");
  return result;
}
export function createProgressShare(
  data: AppData,
  scope: { sessions: boolean; tests: boolean; plan: boolean },
  label: string,
  catalog: Drill[],
  now = new Date(),
  key = `share-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
): ProgressShare {
  const report = progressReport(data, 30, now);
  const result = {
    format: "breakaway-progress-share",
    version: 1,
    id: key,
    label,
    createdAt: now.toISOString(),
    permission: "view-this-snapshot",
    ...(scope.sessions
      ? {
          sessions: report.sessions
            .slice(0, 20)
            .map(({ date, seconds, done, total, completed }) => ({
              date,
              seconds,
              done,
              total,
              completed,
            })),
        }
      : {}),
    ...(scope.tests
      ? {
          tests: report.skills
            .flatMap((s) => s.history)
            .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
            .slice(0, 12)
            .map(({ id, date, skill, protocolVersion, value }) => ({
              id,
              date,
              skill,
              protocolVersion,
              value,
            })),
        }
      : {}),
    ...(scope.plan
      ? {
          plan: {
            ids: trainingPlanToday(data, catalog, now).slice(0, 8),
            minutes: sessionMinutesToday(data, now),
          },
        }
      : {}),
  };
  return readProgressShare(JSON.stringify(result));
}
export function readSessionAssignment(raw: string): SessionAssignment {
  const v = parse(raw);
  if (
    v.format !== "breakaway-session" ||
    v.version !== 1 ||
    !id(v.id) ||
    !date(v.createdAt) ||
    !text(v.from, 48) ||
    !text(v.title, 80) ||
    !Array.isArray(v.ids) ||
    !v.ids.length ||
    v.ids.length > 8 ||
    !v.ids.every(id) ||
    new Set(v.ids).size !== v.ids.length ||
    typeof v.minutes !== "number" ||
    ![10, 15, 20, 30].includes(v.minutes) ||
    typeof v.note !== "string" ||
    v.note.length > 500
  )
    throw Error(
      "Choose a Breakaway session file with 1–8 unique drills and a supported duration.",
    );
  return {
    format: "breakaway-session",
    version: 1,
    id: v.id as string,
    createdAt: v.createdAt,
    from: (v.from as string).trim(),
    title: (v.title as string).trim(),
    ids: [...v.ids] as string[],
    minutes: Number(v.minutes) as SessionAssignment["minutes"],
    note: v.note.trim(),
  };
}
export function assignmentIssues(
  data: AppData,
  assignment: SessionAssignment,
  catalog: Drill[],
  now = new Date(),
) {
  const profile = profileForToday(data, now);
  return assignment.ids.flatMap((id) => {
    const drill = catalog.find((d) => d.id === id);
    return !drill
      ? ["A drill is not available in this version of the app."]
      : !allowed(drill, profile)
        ? [
            `${drill.name} needs ${drill.gear.join(" + ") || "a ball"} and ${drill.space.toLowerCase()}.`,
          ]
        : [];
  });
}
export type AssignmentUndo = {
  plan: string[];
  customized?: boolean;
  todaySession: AppData["todaySession"];
  revision: string;
};
const revision = (data: AppData) =>
  JSON.stringify([
    data.plan,
    data.planCustomized,
    data.todaySession,
    data.profile,
    data.dailyReadiness,
    data.trainingProgram,
  ]);
export function applySessionAssignment(
  data: AppData,
  value: SessionAssignment,
  catalog: Drill[],
  now = new Date(),
) {
  const assignment = readSessionAssignment(JSON.stringify(value));
  if (data.active) throw Error("Finish your current session before using another plan.");
  const issues = assignmentIssues(data, assignment, catalog, now);
  if (issues.length) throw Error(issues.join(" "));
  const next = setTodayMinutes(
    { ...data, plan: [...assignment.ids], planCustomized: true },
    assignment.minutes,
    now,
  );
  return {
    data: next,
    undo: {
      plan: [...data.plan],
      customized: data.planCustomized,
      todaySession: data.todaySession,
      revision: revision(next),
    } as AssignmentUndo,
  };
}
export function undoSessionAssignment(data: AppData, undo: AssignmentUndo) {
  if (data.active || revision(data) !== undo.revision) return null;
  return {
    ...data,
    plan: [...undo.plan],
    planCustomized: undo.customized,
    todaySession: undo.todaySession,
  };
}
export function sharedTestLabel(test: SkillAssessment) {
  const p = assessmentProtocols[test.skill];
  return `${p.title}: ${test.value}${p.measure === "seconds" ? " s" : ""}`;
}
