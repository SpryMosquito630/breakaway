import type { AppData, Drill, History } from "../domain/model";
import {
  assessmentProtocols,
  sanitizeAssessments,
  type SkillAssessment,
} from "../domain/assessments";
import { sanitizeAchievementContext } from "../domain/achievementContext";
import { sanitizePracticeNotes } from "../domain/practiceJournal";
import { dayKey, practiceEvents, type PracticeEvent } from "../progression/engine";
import {
  allAchievementTracks,
  activePositionTrackIds,
  type AchievementTrack,
  type AchievementTrackDefinition,
} from "./achievementTracks";
import type { Achievement } from "./achievements";
import type { AwardLedger } from "./awardLedger";

type PracticeFact = Omit<PracticeEvent, "date"> & {
  date: string;
  version: number;
  focused: boolean;
};
type SessionFact = { date: string; day: string };
type AssessmentFact = SkillAssessment & { day: string };
type ActionFact = {
  type: "review" | "first-connection" | "friend-check";
  id: string;
  at: string;
};
export type AchievementAction =
  | { type: "review"; id: string; takeaway: string; at?: string }
  | {
      type: "first-connection";
      id: string;
      followed: boolean;
      realPlayer: boolean;
      at?: string;
    }
  | { type: "friend-check"; id: string; session: History; at?: string };
export type AchievementTrackLedger = {
  version: 1;
  practice: Record<string, PracticeFact>;
  sessions: Record<string, SessionFact>;
  assessments: Record<string, AssessmentFact>;
  reflections: Record<string, string>;
  actions: Record<string, ActionFact>;
  weeks: Record<string, { days: string[]; recordedAt: string }>;
  earned: Record<string, string>;
  longest: number;
};
export const achievementTrackLedgerKey = "breakaway-achievement-tracks-v1";
export const initialAchievementTrackLedger = (): AchievementTrackLedger => ({
  version: 1,
  practice: {},
  sessions: {},
  assessments: {},
  reflections: {},
  actions: {},
  weeks: {},
  earned: {},
  longest: 0,
});
/** An opaque deduplication key, never a clip path, title or takeaway. */
export function reviewAchievementKey(id: string): string {
  let a = 2166136261,
    b = 2246822507;
  for (let i = 0; i < id.length; i++) {
    a = Math.imul(a ^ id.charCodeAt(i), 16777619) >>> 0;
    b = Math.imul(b ^ id.charCodeAt(i), 3266489909) >>> 0;
  }
  return `clip-${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}`;
}
export function hasAchievementAction(
  ledger: AchievementTrackLedger,
  type: ActionFact["type"],
  id: string,
): boolean {
  const key =
    type === "review"
      ? reviewAchievementKey(id)
      : type === "first-connection"
        ? "real-player"
        : id;
  return Boolean(ledger.actions[`${type}:${key}`]);
}
const validId = (id: unknown): id is string =>
  typeof id === "string" &&
  id.length > 0 &&
  id.length <= 500 &&
  !["__proto__", "constructor", "prototype"].includes(id);
const validAt = (at: unknown, now: Date): at is string =>
  typeof at === "string" &&
  Number.isFinite(Date.parse(at)) &&
  Date.parse(at) <= now.getTime();
const validDay = (day: unknown, now: Date): day is string =>
  typeof day === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  day <= dayKey(now) &&
  Number.isFinite(Date.parse(`${day}T12:00:00Z`)) &&
  new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day;
const entries = (value: unknown): [string, any][] =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value)
    : [];
const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function achievementWeek(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return dayKey(date);
}
function weekDays(week: string, selected: readonly string[]): string[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${week}T12:00:00`);
    date.setDate(date.getDate() + index);
    return selected.includes(weekdayNames[date.getDay()]) ? dayKey(date) : null;
  }).filter((day): day is string => day !== null);
}
/** Completion status is corroborated by saved completed result rows, not navigation state. */
export function fullyCompletedSession(session: History): boolean {
  return (
    session.completed === true &&
    Number.isInteger(session.total) &&
    session.total > 0 &&
    session.done === session.total &&
    session.skipped === 0 &&
    session.drills?.length === session.total &&
    session.drills.every(
      (row) =>
        validId(row.id) &&
        row.status === "done" &&
        row.seconds >= 30 &&
        Number.isFinite(row.seconds) &&
        Number.isInteger(row.version) &&
        row.version > 0 &&
        [1, 2, 3].includes(row.difficulty),
    ) &&
    new Set(session.drills.map((row) => `${row.id}:${row.version}:${row.difficulty}`))
      .size === session.total &&
    Number.isFinite(session.seconds) &&
    session.seconds >= session.drills.reduce((n, row) => n + row.seconds, 0)
  );
}
export function restoreAchievementTrackLedger(
  value: unknown,
  now = new Date(),
): AchievementTrackLedger {
  const clean = initialAchievementTrackLedger();
  if (!value || typeof value !== "object" || (value as any).version !== 1) return clean;
  const raw = value as AchievementTrackLedger;
  for (const [id, item] of entries(raw.practice)) {
    if (
      !validId(id) ||
      !item ||
      !validAt(item.date, now) ||
      !validDay(item.day, now) ||
      !validId(item.drill) ||
      typeof item.skill !== "string" ||
      item.skill.length > 100 ||
      !Number.isInteger(item.seconds) ||
      item.seconds < 30 ||
      ![1, 2, 3].includes(item.difficulty) ||
      !Number.isInteger(item.version) ||
      item.version < 1
    )
      continue;
    clean.practice[id] = {
      id,
      date: new Date(item.date).toISOString(),
      day: item.day,
      drill: item.drill,
      skill: item.skill,
      seconds: item.seconds,
      difficulty: item.difficulty,
      version: item.version,
      focused: item.focused === true,
    };
  }
  for (const [id, item] of entries(raw.sessions))
    if (validId(id) && item && validAt(item.date, now) && validDay(item.day, now))
      clean.sessions[id] = { date: new Date(item.date).toISOString(), day: item.day };
  for (const [id, item] of entries(raw.assessments)) {
    const valid = sanitizeAssessments([item])[0];
    if (
      validId(id) &&
      valid &&
      valid.id === id &&
      validAt(valid.date, now) &&
      validDay(item.day, now)
    )
      clean.assessments[id] = { ...valid, day: item.day };
  }
  for (const [id, date] of entries(raw.reflections))
    if (validId(id) && validAt(date, now) && clean.sessions[id])
      clean.reflections[id] = new Date(date).toISOString();
  for (const [key, item] of entries(raw.actions))
    if (
      item &&
      validId(item.id) &&
      key === `${item.type}:${item.id}` &&
      ["review", "first-connection", "friend-check"].includes(item.type) &&
      (item.type !== "first-connection" || item.id === "real-player") &&
      (item.type !== "review" || /^clip-[0-9a-f]{16}$/.test(item.id)) &&
      (item.type !== "friend-check" || !!clean.sessions[item.id]) &&
      validAt(item.at, now)
    ) {
      const id =
        item.type === "first-connection"
          ? "real-player"
          : item.type === "review" && !/^clip-[0-9a-f]{16}$/.test(item.id)
            ? reviewAchievementKey(item.id)
            : item.id;
      clean.actions[`${item.type}:${id}`] = {
        type: item.type,
        id,
        at: new Date(item.at).toISOString(),
      };
    }
  for (const [week, item] of entries(raw.weeks)) {
    if (
      !validDay(week, now) ||
      achievementWeek(week) !== week ||
      !item ||
      !validAt(item.recordedAt, now) ||
      achievementWeek(dayKey(new Date(item.recordedAt))) !== week ||
      !Array.isArray(item.days)
    )
      continue;
    clean.weeks[week] = {
      days: weekdayNames.filter((day) => item.days.includes(day)),
      recordedAt: new Date(item.recordedAt).toISOString(),
    };
  }
  const allowed = new Set(
    allAchievementTracks.flatMap((track) =>
      track.targets.map((target) => `${track.id}:${target}`),
    ),
  );
  for (const [id, date] of entries(raw.earned))
    if (allowed.has(id) && validAt(date, now))
      clean.earned[id] = new Date(date).toISOString();
  if (Number.isSafeInteger(raw.longest) && raw.longest >= 0 && raw.longest <= 100000)
    clean.longest = raw.longest;
  return clean;
}
export function recordAchievementActionInLedger(
  ledger: AchievementTrackLedger,
  action: AchievementAction,
  now = new Date(),
): AchievementTrackLedger {
  const at = action.at ?? now.toISOString();
  if (!validId(action.id) || !validAt(at, now)) return ledger;
  if (
    action.type === "review" &&
    (!action.takeaway.trim() || action.takeaway.length > 500)
  )
    return ledger;
  if (
    action.type === "first-connection" &&
    (!action.followed ||
      !action.realPlayer ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        action.id,
      ))
  )
    return ledger;
  if (
    action.type === "friend-check" &&
    (action.id !== action.session.id ||
      !fullyCompletedSession(action.session) ||
      !validAt(action.session.date, now) ||
      Date.parse(at) < Date.parse(action.session.date))
  )
    return ledger;
  const id =
    action.type === "first-connection"
      ? "real-player"
      : action.type === "review"
        ? reviewAchievementKey(action.id)
        : action.id;
  const key = `${action.type}:${id}`;
  if (ledger.actions[key]) return ledger;
  const updated = {
    ...ledger,
    sessions:
      action.type === "friend-check" && !ledger.sessions[id]
        ? {
            ...ledger.sessions,
            [id]: {
              date: new Date(action.session.date).toISOString(),
              day: dayKey(new Date(action.session.date)),
            },
          }
        : ledger.sessions,
    actions: {
      ...ledger.actions,
      [key]: { type: action.type, id, at: new Date(at).toISOString() },
    },
  };
  return awardTrackLevels(updated, now);
}
/** Union immutable, validated facts so restoring older training cannot lower or double count lifetime progress. */
export function recordAchievementTraining(
  ledger: AchievementTrackLedger,
  data: AppData,
  catalog: readonly Drill[],
  now = new Date(),
  legacy?: AwardLedger,
): AchievementTrackLedger {
  if (!data.onboarded) return ledger;
  if (data.achievementProgress)
    ledger = mergeAchievementTrackLedgers(
      ledger,
      restoreAchievementTrackLedger(data.achievementProgress, now),
    );
  const practice = { ...ledger.practice },
    sessions = { ...ledger.sessions },
    assessments = { ...ledger.assessments },
    reflections = { ...ledger.reflections },
    weeks = { ...ledger.weeks },
    earned = { ...ledger.earned };
  const events = practiceEvents(data.history, catalog, now);
  const eventIds = new Set(events.map((event) => event.id));
  const history = [...data.history].sort(
    (a, b) => Date.parse(a.date) - Date.parse(b.date),
  );
  const admitted = new Map<string, History>();
  for (const h of history)
    if (validId(h.id) && validAt(h.date, now) && !admitted.has(h.id))
      admitted.set(h.id, h);
  for (const h of admitted.values()) {
    const validEvents = practiceEvents([h], catalog, now).filter((event) =>
      eventIds.has(event.id),
    );
    const context = sanitizeAchievementContext(h.achievementContext);
    const contextual = context && Date.parse(context.startedAt) <= Date.parse(h.date);
    for (const event of validEvents)
      if (!practice[event.id]) {
        const result = h.drills?.find(
          (row) =>
            row.id === event.drill &&
            row.difficulty === event.difficulty &&
            row.status === "done",
        );
        practice[event.id] = {
          ...event,
          date: event.date.toISOString(),
          version: result?.version ?? 1,
          focused: !!contextual && context.focusSkills.includes(event.skill),
        };
      }
    if (!sessions[h.id] && fullyCompletedSession(h) && validEvents.length === h.total)
      sessions[h.id] = {
        date: new Date(h.date).toISOString(),
        day: dayKey(new Date(h.date)),
      };
  }
  for (const item of sanitizeAssessments(data.assessments).sort((a, b) =>
    a.date.localeCompare(b.date),
  ))
    if (validId(item.id) && validAt(item.date, now) && !assessments[item.id])
      assessments[item.id] = { ...item, day: dayKey(new Date(item.date)) };
  for (const note of sanitizePracticeNotes(data.practiceNotes).sort((a, b) =>
    a.date.localeCompare(b.date),
  ))
    if (
      note.sessionId &&
      sessions[note.sessionId] &&
      validAt(note.date, now) &&
      Date.parse(note.date) >= Date.parse(sessions[note.sessionId].date) &&
      !reflections[note.sessionId]
    )
      reflections[note.sessionId] = new Date(note.date).toISOString();
  const week = achievementWeek(dayKey(now));
  if (!weeks[week])
    weeks[week] = {
      days: weekdayNames.filter((day) => data.profile.days.includes(day)),
      recordedAt: now.toISOString(),
    };
  if (legacy)
    for (const track of allAchievementTracks)
      if (track.legacyKind)
        for (const target of track.targets) {
          const date = legacy.earned[`${track.legacyKind}:${target}`];
          if (date && !earned[`${track.id}:${target}`] && validAt(date, now))
            earned[`${track.id}:${target}`] = date;
        }
  const updated = {
    ...ledger,
    practice,
    sessions,
    assessments,
    reflections,
    weeks,
    earned,
    longest: ledger.longest,
  };
  return awardTrackLevels(updated, now, new Set(activePositionTrackIds(data)));
}
type Crossing = { value: number; at: string };
/** Existing local evidence and earned dates win collisions. */
export function mergeAchievementTrackLedgers(
  local: AchievementTrackLedger,
  incoming: AchievementTrackLedger,
): AchievementTrackLedger {
  return {
    version: 1,
    practice: { ...incoming.practice, ...local.practice },
    sessions: { ...incoming.sessions, ...local.sessions },
    assessments: { ...incoming.assessments, ...local.assessments },
    reflections: { ...incoming.reflections, ...local.reflections },
    actions: { ...incoming.actions, ...local.actions },
    weeks: { ...incoming.weeks, ...local.weeks },
    earned: { ...incoming.earned, ...local.earned },
    longest: Math.max(local.longest, incoming.longest),
  };
}
function countCrossings(dates: readonly string[]): Crossing[] {
  return [...dates].sort().map((at, index) => ({ value: index + 1, at }));
}
function uniqueCrossings<T>(
  items: readonly T[],
  key: (item: T) => string,
  at: (item: T) => string,
): Crossing[] {
  const first = new Map<string, string>();
  for (const item of items) {
    const date = at(item);
    const id = key(item);
    if (!first.has(id) || date < first.get(id)!) first.set(id, date);
  }
  return countCrossings([...first.values()]);
}
export function rolePracticeMatches(
  track: AchievementTrackDefinition,
  event: Pick<PracticeFact, "drill" | "version" | "difficulty">,
): boolean {
  if (event.version < 1 || event.version > 4) return false;
  if (track.id === "role-two-foot-finishing")
    return (
      event.drill === "finish-set-place" && event.difficulty === 2 && event.version === 4
    );
  return track.drillIds?.includes(event.drill) ?? false;
}
function metrics(ledger: AchievementTrackLedger, now: Date): Map<string, Crossing[]> {
  const result = new Map<string, Crossing[]>();
  const events = Object.values(ledger.practice).sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
  const sessions = Object.values(ledger.sessions);
  result.set(
    "showing-up",
    uniqueCrossings(
      events,
      (item) => item.day,
      (item) => item.date,
    ),
  );
  result.set("drill-finisher", countCrossings(events.map((item) => item.date)));
  result.set("session-finisher", countCrossings(sessions.map((item) => item.date)));
  result.set(
    "long-game",
    uniqueCrossings(
      sessions,
      (item) => achievementWeek(item.day),
      (item) => item.date,
    ),
  );
  result.set(
    "explorer",
    uniqueCrossings(
      events,
      (item) => item.drill,
      (item) => item.date,
    ),
  );
  let seconds = 0;
  result.set(
    "time-on-ball",
    events.map((item) => ({
      value: Math.floor((seconds += item.seconds) / 60),
      at: item.date,
    })),
  );
  const weakerFootIds = new Set([
    "weak",
    "weak-roll",
    "weak-v",
    "weak-cut",
    "weak-juggle-catch",
    "weak-release-support",
  ]);
  result.set(
    "both-feet",
    countCrossings(
      events
        .filter(
          (item) =>
            weakerFootIds.has(item.drill) &&
            item.skill === "Weaker foot" &&
            item.version >= 1 &&
            item.version <= 4,
        )
        .map((item) => item.date),
    ),
  );
  result.set(
    "focused",
    countCrossings(events.filter((item) => item.focused).map((item) => item.date)),
  );
  const tests = Object.values(ledger.assessments).sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
  result.set(
    "benchmark",
    uniqueCrossings(
      tests,
      (item) => `${item.skill}:${item.protocolVersion}:${item.day}`,
      (item) => item.date,
    ),
  );
  const best = new Map<string, number>(),
    improved = new Map<string, string>();
  for (const item of tests) {
    const key = `${item.skill}:${item.protocolVersion}`,
      previous = best.get(key),
      lower = assessmentProtocols[item.skill].measure === "seconds";
    if (previous === undefined) best.set(key, item.value);
    else if (lower ? item.value < previous : item.value > previous) {
      best.set(key, item.value);
      if (!improved.has(`${key}:${item.day}`))
        improved.set(`${key}:${item.day}`, item.date);
    }
  }
  result.set("personal-best", countCrossings([...improved.values()]));
  result.set("reflective-player", countCrossings(Object.values(ledger.reflections)));
  for (const [type, track] of [
    ["review", "film-student"],
    ["first-connection", "first-connection"],
    ["friend-check", "training-partner"],
  ] as const)
    result.set(
      track,
      countCrossings(
        Object.values(ledger.actions)
          .filter((item) => item.type === type)
          .map((item) => item.at),
      ),
    );
  const active = new Map<string, string>();
  for (const event of events)
    if (!active.has(event.day)) active.set(event.day, event.date);
  let run = 0,
    longest = 0,
    lastDay: string | null = null;
  const streak: Crossing[] = [],
    completedWeeks: string[] = [];
  for (const [week, snapshot] of Object.entries(ledger.weeks).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const required = weekDays(week, snapshot.days),
      recordedDay = dayKey(new Date(snapshot.recordedAt));
    const eligible = required.length > 0 && recordedDay <= required[0];
    if (!eligible) {
      run = 0;
      lastDay = null;
      continue;
    }
    for (const day of required) {
      if (day > dayKey(now)) break;
      if (lastDay && achievementWeek(day) > achievementWeek(lastDay)) {
        const expected = new Date(`${achievementWeek(lastDay)}T12:00:00`);
        expected.setDate(expected.getDate() + 7);
        if (dayKey(expected) !== week) run = 0;
      }
      if (active.has(day)) {
        run++;
        if (run > longest) {
          longest = run;
          streak.push({ value: longest, at: active.get(day)! });
        }
      } else if (day < dayKey(now)) run = 0;
      lastDay = day;
    }
    const complete = required.every((day) =>
      sessions.some((session) => session.day === day),
    );
    if (complete)
      completedWeeks.push(
        sessions
          .filter((item) => required.includes(item.day))
          .map((item) => item.date)
          .sort()
          .at(-1)!,
      );
  }
  if (ledger.longest > longest)
    streak.push({ value: ledger.longest, at: events.at(-1)?.date ?? now.toISOString() });
  result.set("on-a-roll", streak);
  result.set("plan-keeper", countCrossings(completedWeeks));
  for (const track of allAchievementTracks.filter((item) => item.category === "position"))
    result.set(
      track.id,
      countCrossings(
        events
          .filter((event) => rolePracticeMatches(track, event))
          .map((item) => item.date),
      ),
    );
  return result;
}
function awardTrackLevels(
  ledger: AchievementTrackLedger,
  now: Date,
  activeRoleIds: ReadonlySet<string> = new Set(),
): AchievementTrackLedger {
  const counts = metrics(ledger, now),
    earned = { ...ledger.earned };
  for (const track of allAchievementTracks) {
    if (track.category === "position" && !activeRoleIds.has(track.id)) continue;
    for (const target of track.targets) {
      const id = `${track.id}:${target}`;
      if (!earned[id]) {
        const crossing = counts.get(track.id)?.find((item) => item.value >= target);
        if (crossing) earned[id] = crossing.at;
      }
    }
  }
  const longest = Math.max(
    ledger.longest,
    ...(counts.get("on-a-roll") ?? []).map((item) => item.value),
    0,
  );
  return { ...ledger, earned, longest };
}
/** Cloud-only legacy rows are presentation-only; they never enter the durable local ledger. */
export function projectAchievementTracks(
  ledger: AchievementTrackLedger,
  data: AppData,
  legacyItems: readonly Achievement[] = [],
  now = new Date(),
): { tracks: AchievementTrack[]; archivedTracks: AchievementTrack[] } {
  // Imported evidence is part of the already committed training save. It can be
  // rendered immediately while the independently persisted feature store catches up.
  if (data.achievementProgress)
    ledger = mergeAchievementTrackLedgers(
      ledger,
      restoreAchievementTrackLedger(data.achievementProgress, now),
    );
  const values = metrics(ledger, now),
    active = new Set(activePositionTrackIds(data));
  const projected = allAchievementTracks.map((definition): AchievementTrack => {
    const levels = definition.targets.map((target, index) => ({
      id: `${definition.id}:${target}`,
      level: index + 1,
      target,
      earnedAt:
        ledger.earned[`${definition.id}:${target}`] ??
        (definition.legacyKind
          ? legacyItems.find((item) => item.id === `${definition.legacyKind}:${target}`)
              ?.earnedAt
          : null) ??
        null,
    }));
    const currentIndex = levels.findLastIndex((item) => !!item.earnedAt),
      current = levels[currentIndex] ?? null,
      next = levels[currentIndex + 1] ?? null;
    // Remote values are not generalized to other tiers or unrelated tracks.
    const localValue = Math.max(
      0,
      ...(values.get(definition.id) ?? []).map((item) => item.value),
    );
    const remoteNext =
      definition.legacyKind && next
        ? (legacyItems.find(
            (item) => item.id === `${definition.legacyKind}:${next.target}`,
          )?.value ?? 0)
        : 0;
    const value = Math.max(localValue, current?.target ?? 0, remoteNext);
    return {
      ...definition,
      level: currentIndex + 1,
      totalLevels: levels.length,
      current,
      next,
      levels,
      value,
      progress: Math.min(value, next?.target ?? levels.at(-1)!.target),
      complete: next === null,
      archived: definition.category === "position" && !active.has(definition.id),
      oneTime: levels.length === 1,
    };
  });
  return {
    tracks: projected.filter((item) => !item.archived),
    archivedTracks: projected.filter((item) => item.archived && item.level > 0),
  };
}
