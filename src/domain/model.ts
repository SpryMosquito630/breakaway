import type { Playlist, TrainingPreferences, DailyReadiness } from "./training";
import type { SkillAssessment } from "./assessments";
export type Goal =
  | "Ball control"
  | "Dribbling"
  | "Passing"
  | "Weaker foot"
  | "Finishing"
  | "Defending"
  | "Quickness"
  | "Stamina";
export const positions = [
  "Goalkeeper",
  "Defender",
  "Midfielder",
  "Forward",
  "Still exploring",
] as const;
export type Position = (typeof positions)[number];
export const ageBands = ["under13", "13to17", "adult"] as const;
export type AgeBand = (typeof ageBands)[number];
export type Profile = {
  /** Chosen once at first setup; presentation baseline, never a saved skill test. */
  startingOverall?: import("./playerCardRatings").StartingOverall;
  /** Frozen six-skill game distribution; portable, never assessment results. */
  startingStats?: import("./playerCardRatings").StartingStats;
  ageBand?: AgeBand;
  position?: Position;
  goal: Goal;
  experience: string;
  days: string[];
  minutes: number;
  gear: string[];
  space: string;
};
export type Drill = {
  id: string;
  name: string;
  skill: string;
  gear: string[];
  space: string;
  level: string;
  /** Limits automatic recommendations; explicit drill and path choices remain available. */
  recommendedPositions?: readonly Position[];
  cue: string;
  steps: string[];
  tip: string;
  version?: number;
  difficulty?: 1 | 2 | 3;
  variants?: {
    difficulty: 1 | 2 | 3;
    label: string;
    target: string;
    cue: string;
    steps: string[];
    tip: string;
  }[];
};
export type DrillResult = {
  /** Planned slot; replacement attempts retain the same slot. Older records omit it. */
  slot?: number;
  /** Promoted legacy work follows previously completed events in the time budget. */
  legacyPartial?: true;
  /** Completed-drill checkpoint evidence; shorter work keeps normal training credit. */
  fullDrill?: boolean;
  /** Immutable event time once this drill is recorded, including resumable checkpoints. */
  recordedAt?: string;
  id: string;
  version: number;
  difficulty: number;
  status: "done" | "partial" | "skipped";
  seconds: number;
};
/** Legacy partial rows with recorded work receive the same credit as new work. */
export function creditedDrillResult(result: DrillResult): boolean {
  return (
    (result.status === "done" || result.status === "partial") &&
    !!result.id &&
    Number.isInteger(result.version) &&
    result.version >= 1 &&
    [1, 2, 3].includes(result.difficulty) &&
    Number.isFinite(result.seconds) &&
    result.seconds >= 1
  );
}
export function trainingResultStatus(result: DrillResult): "done" | "skipped" {
  return creditedDrillResult(result) ? "done" : "skipped";
}

/** Pure, idempotent compatibility read for previously saved partial training.
 * Slots prevent replacement attempts from completing untouched planned drills.
 * Legacy rows keep their revision/stage identity; no missing evidence is invented. */
export function normalizeHistoryCredit(history: History): History {
  if (!history.drills?.some((row) => row.status === "partial")) return history;
  const drills = history.drills.map((row) =>
    row.status === "partial"
      ? { ...row, status: trainingResultStatus(row), legacyPartial: true as const }
      : row,
  );
  const done = creditedDrillCount(drills, history.total, history.seconds);
  const skipped = Math.min(Math.max(0, history.total - done), skippedDrillCount(drills));
  return {
    ...history,
    drills,
    done,
    skipped,
    completed: history.total > 0 && done === history.total,
  };
}

/** One allocator keeps counts, XP and League facts on the same recorded-time budget. */
export function creditedDrillResults(
  results: readonly DrillResult[],
  budget: number,
): { result: DrillResult; seconds: number }[] {
  const credited: { result: DrillResult; seconds: number }[] = [];
  const seen = new Set<string>();
  let remaining = Math.floor(budget);
  if (!(remaining > 0)) return credited;
  // Old qualifying events retain their immutable IDs and original budget priority.
  const previous = (row: DrillResult) =>
    row.status === "done" && !row.legacyPartial && row.seconds >= 30;
  for (const result of [
    ...results.filter((row) => row.fullDrill === true),
    ...results.filter((row) => row.fullDrill !== true && previous(row)),
    ...results.filter((row) => row.fullDrill !== true && !previous(row)),
  ]) {
    const signature = `${result.id}:${result.version}:${result.difficulty}`;
    if (!creditedDrillResult(result) || seen.has(signature)) continue;
    const seconds = Math.min(Math.floor(result.seconds), remaining);
    if (seconds <= 0) continue;
    seen.add(signature);
    remaining -= seconds;
    credited.push({ result, seconds });
  }
  return credited;
}

export function creditedDrillCount(
  results: readonly DrillResult[],
  total: number,
  seconds = Infinity,
): number {
  if (!Number.isInteger(total) || total <= 0) return 0;
  const slots = new Set(
    creditedDrillResults(results, seconds).map(({ result }) =>
      Number.isInteger(result.slot) && result.slot! >= 0 && result.slot! < total
        ? `slot:${result.slot}`
        : `${result.id}:${result.version}:${result.difficulty}`,
    ),
  );
  return Math.min(total, slots.size);
}

function skippedDrillCount(results: readonly DrillResult[]): number {
  const key = (row: DrillResult) =>
    Number.isInteger(row.slot) && row.slot! >= 0
      ? `slot:${row.slot}`
      : `${row.id}:${row.version}:${row.difficulty}`;
  const trained = new Set(results.filter(creditedDrillResult).map(key));
  return new Set(
    results
      .filter((row) => trainingResultStatus(row) === "skipped" && !trained.has(key(row)))
      .map(key),
  ).size;
}

export type DrillSnapshot = {
  version: number;
  difficulty: number;
  name?: string;
  cue?: string;
  steps?: string[];
  tip?: string;
  target?: string;
};
export type Active = {
  /** Present only for drills explicitly started in the set-aware flow. */
  setClock?: { work: number[]; index: number; phase: "work" | "rest"; remaining: number };
  /** Omitted work seconds per frozen set; legacy blocks have one entry. */
  skippedWork?: number[];
  achievementContext?: import("./achievementContext").AchievementContext;
  program?: import("./trainingProgram").ProgramTag;
  /** Frozen when the first block starts; absent until then. */
  backgroundClock?: boolean;
  id: string;
  ids: string[];
  index: number;
  duration: number;
  remaining: number;
  elapsed: number;
  done: number;
  skipped: number;
  running: boolean;
  warmed: boolean;
  phase: "setup" | "timer";
  last: number;
  blockElapsed?: number;
  results?: DrillResult[];
  snapshots?: Record<string, DrillSnapshot>;
  warningSent?: boolean;
  finishSent?: boolean;
};
export type History = {
  achievementContext?: import("./achievementContext").AchievementContext;
  program?: import("./trainingProgram").ProgramTag;
  id: string;
  date: string;
  seconds: number;
  done: number;
  skipped: number;
  total: number;
  completed: boolean;
  effort?: string;
  drills?: DrillResult[];
};
export type Benchmark = { id: string; date: string; count: number };
export type TodaySession = { date: string; minutes: 10 | 15 | 20 | 30 };
export type AppData = {
  /** Portable training-role selection, separate from private onboarding reflections. */
  achievementPositionDetail?: string;
  /** Portable evidence retained for retry if feature persistence fails after a training restore. */
  achievementProgress?: import("../social/achievementTrackLedger").AchievementTrackLedger;
  practiceNotes?: import("./practiceJournal").PracticeNote[];
  trainingProgram?: import("./trainingProgram").TrainingProgram;
  /** One-time ordinary-plan adoption, or an explicit choice to keep ordinary sessions. */
  positionProgramSetupHandled?: boolean;
  /** Optional onboarding reflections stored only on this device. */
  onboardingAnswers?: import("./onboardingFlow").OnboardingAnswers;
  backgroundPractice?: boolean;
  version: 1;
  customDrills?: Drill[];
  trainingRecoveryNotice?: string;
  favorites?: string[];
  playlists?: Playlist[];
  trainingPreferences?: TrainingPreferences;
  dailyReadiness?: DailyReadiness;
  planCustomized?: boolean;
  todaySession?: TodaySession;
  onboarded: boolean;
  profile: Profile;
  plan: string[];
  active: Active | null;
  history: History[];
  benchmarks: Benchmark[];
  assessments?: SkillAssessment[];
};
export const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const goals: Goal[] = [
  "Ball control",
  "Dribbling",
  "Passing",
  "Weaker foot",
  "Finishing",
  "Defending",
  "Quickness",
  "Stamina",
];
export const initialData = (): AppData => ({
  version: 1,
  planCustomized: false,
  onboarded: false,
  profile: {
    goal: "Ball control",
    experience: "New to training",
    days: ["Mon", "Wed", "Fri"],
    minutes: 15,
    gear: [],
    space: "Small space",
  },
  plan: [],
  active: null,
  history: [],
  benchmarks: [],
});
export function allowed(d: Drill, p: Profile) {
  return (
    d.gear.every((g) => p.gear.includes(g)) &&
    (p.space === "Open space" || d.space === "Small space")
  );
}
/** Position supports the chosen focus; no specialist goalkeeper curriculum is implied. */
export function positionSupportSkills(position?: Position): readonly string[] {
  switch (position) {
    case "Goalkeeper":
    case "Defender":
      return ["Passing", "Ball control"];
    case "Midfielder":
      return ["Passing", "Weaker foot"];
    case "Forward":
      return ["Dribbling", "Ball control"];
    default:
      return [];
  }
}
export function positionPriority(d: Drill, p: Profile) {
  const index = positionSupportSkills(p.position).indexOf(d.skill);
  return index < 0 ? 0 : 2 - index;
}
export function recommendedForPosition(d: Drill, p: Profile) {
  return (
    !d.recommendedPositions ||
    (p.position !== undefined && d.recommendedPositions.includes(p.position))
  );
}
// Existing catalog drills that rehearse a useful part of each role. These only
// guide generated plans; every drill stays available for explicit selection.
const positionDrills: Partial<Record<Position, readonly string[]>> = {
  Goalkeeper: [
    "keeper-hold",
    "keeper-roll",
    "keeper-lateral-set-catch",
    "keeper-one-bounce-track",
    "keeper-ground-collect",
    "keeper-support-angle",
    "keeper-backpass-exit",
    "keeper-throw-reset",
  ],
  Defender: [
    "defend-jockey",
    "defend-close-set",
    "shield-turn",
    "pass-brake",
    "defend-screen-gate",
    "defend-read-intercept",
    "defend-recover-inside",
    "defend-deny-turn",
    "defend-intercept-release",
    "defend-press-or-drop",
    "pass-driven-ground",
  ],
  Midfielder: [
    "receive-across",
    "wall-open",
    "partner-first",
    "pass-angle",
    "gate-pass",
    "weak",
    "receive-moving-gate",
    "pass-support-triangle",
    "pass-wall-switch-target",
    "pass-carry-release",
    "pass-reverse-angle",
    "weak-release-support",
  ],
  Forward: [
    "finish-set-place",
    "finish-touch-wall",
    "turn",
    "inside-cut",
    "outside-cut",
    "carry-scan",
    "gates",
    "finish-first-time-ground",
    "finish-arrive-cutback",
    "finish-back-goal-turn",
    "finish-combination-run",
    "finish-diagonal-arrival",
    "dribble-two-gate-duel",
    "defend-curve-screen",
  ],
};
/** Reserve a role drill alongside the chosen focus, using only eligible content. */
export function positionPlan(
  all: Drill[],
  p: Profile,
  focusOffset = 0,
  positionOffset = 0,
): string[] | undefined {
  const roleIds = p.position && positionDrills[p.position];
  if (!roleIds) return undefined;
  const eligible = all.filter((d) => allowed(d, p) && recommendedForPosition(d, p));
  const rotate = (list: Drill[], offset: number) =>
    list.map((_, i) => list[(i + ((offset % list.length) + list.length)) % list.length]);
  // Experience orders the pool before scheduled rotation, as in focus rotation.
  const atExperience = (list: Drill[], offset: number) =>
    rotate(
      [
        ...list.filter((d) => d.level === p.experience),
        ...list.filter((d) => d.level !== p.experience),
      ],
      offset,
    );
  let role = roleIds.flatMap((id) => eligible.filter((d) => d.id === id));
  if (!role.length) {
    // Catalogs without the keeper additions still offer receiving/distribution.
    const preferred = eligible.filter((d) => positionPriority(d, p) > 0);
    const support = preferred.filter((d) => d.skill !== p.goal);
    role = support.length ? support : preferred;
  }
  const reserved = atExperience(role, positionOffset)[0];
  const focus = atExperience(
    eligible.filter((d) => d.skill === p.goal && d.id !== reserved?.id),
    focusOffset,
  ).slice(0, 2);
  const fallback = atExperience(eligible, focusOffset);
  return [
    ...new Set([...focus, ...(reserved ? [reserved] : []), ...fallback].map((d) => d.id)),
  ].slice(0, 3);
}
export function matchPlan(all: Drill[], p: Profile) {
  const positioned = positionPlan(all, p);
  if (positioned) return positioned;
  return all
    .filter((d) => allowed(d, p) && recommendedForPosition(d, p))
    .sort(
      (a, b) =>
        Number(b.skill === p.goal) - Number(a.skill === p.goal) ||
        positionPriority(b, p) - positionPriority(a, p) ||
        Number(b.level === p.experience) - Number(a.level === p.experience),
    )
    .slice(0, 3)
    .map((d) => d.id);
}
export function getDrillDuration(minutes: number, count: number) {
  return Math.max(30, Math.floor((minutes * 60 - 120) / Math.max(1, count)));
}
export function snapshotDrill(d?: Drill): DrillSnapshot {
  const difficulty = d?.difficulty ?? 1;
  const variant = d?.variants?.find((v) => v.difficulty === difficulty);
  return {
    version: d?.version ?? 1,
    difficulty,
    ...(d
      ? {
          name: d.name,
          cue: d.cue,
          steps: [...d.steps],
          tip: d.tip,
          target: variant?.target,
        }
      : {}),
  };
}
export function makeSession(
  ids: string[],
  minutes: number,
  now = Date.now(),
  catalog: Drill[] = [],
): Active {
  const duration = getDrillDuration(minutes, ids.length);
  const snapshots: Record<string, DrillSnapshot> = {};
  for (const id of ids) {
    const d = catalog.find((x) => x.id === id);
    snapshots[id] = snapshotDrill(d);
  }
  return {
    id: String(now),
    ids: [...ids],
    index: 0,
    duration,
    remaining: duration,
    elapsed: 0,
    done: 0,
    skipped: 0,
    running: false,
    warmed: false,
    phase: "setup",
    last: now,
    blockElapsed: 0,
    results: [],
    snapshots,
    warningSent: false,
    finishSent: false,
  };
}
export function tick(a: Active, now = Date.now()): Active {
  if (!a.running) return a;
  if (a.setClock) {
    let next = { ...a, setClock: { ...a.setClock }, last: now };
    // A delayed interval may finish its visible segment, never credit unseen sets.
    let delta = Math.min(a.setClock.remaining, Math.max(0, (now - a.last) / 1000));
    while (delta > 0 && next.remaining > 0) {
      const segment = next.setClock;
      const used = Math.min(segment.remaining, delta, next.remaining);
      next.remaining = Math.max(0, next.remaining - used);
      if (segment.phase === "work") {
        next.elapsed += used;
        next.blockElapsed = (next.blockElapsed ?? 0) + used;
      }
      delta -= used;
      segment.remaining = Math.max(0, segment.remaining - used);
      if (segment.remaining > 0) break;
      if (segment.phase === "work" && segment.index < segment.work.length - 1) {
        segment.phase = "rest";
        segment.remaining = 10;
      } else if (segment.phase === "rest") {
        segment.index++;
        segment.phase = "work";
        segment.remaining = segment.work[segment.index];
      } else {
        next.remaining = 0;
        break;
      }
      next.warningSent = false;
      next.finishSent = false;
    }
    next.running = next.remaining > 0;
    return next;
  }
  const used = Math.min(a.remaining, Math.max(0, (now - a.last) / 1000));
  return {
    ...a,
    last: now,
    remaining: a.remaining - used,
    elapsed: a.elapsed + used,
    blockElapsed: (a.blockElapsed ?? Math.max(0, a.duration - a.remaining)) + used,
    running: a.remaining - used > 0,
  };
}
export function pause(a: Active, now = Date.now()) {
  return { ...tick(a, now), running: false };
}
export function currentDrillResult(a: Active, _skip = false): DrillResult | null {
  const id = a.ids[a.index];
  if (!id) return null;
  const seconds = Math.round(a.blockElapsed ?? Math.max(0, a.duration - a.remaining));
  const snapshot = a.snapshots?.[id] ?? { version: 1, difficulty: 1 };
  return {
    id,
    ...snapshot,
    slot: a.index,
    status: seconds > 0 ? "done" : "skipped",
    fullDrill:
      a.phase === "timer" &&
      a.remaining <= 0 &&
      seconds > 0 &&
      !a.skippedWork?.some((omitted) => omitted > 0),
    recordedAt: new Date(a.last).toISOString(),
    seconds,
  };
}
export function advance(a: Active, skip = false, now = Date.now()) {
  const t = pause(a, now);
  const result = currentDrillResult(t, skip);
  const completed = result?.status === "done";
  return {
    ...t,
    done: t.done + Number(completed),
    skipped: t.skipped + Number(!completed),
    results: [...(t.results ?? []), ...(result ? [result] : [])],
    index: t.index + 1,
    remaining: t.duration,
    setClock: undefined,
    skippedWork: undefined,
    blockElapsed: 0,
    warningSent: false,
    finishSent: false,
    phase: "setup" as const,
  };
}
export function replaceActiveDrill(
  a: Active,
  index: number,
  id: string,
  drill?: Drill,
  now = Date.now(),
): Active {
  const t = pause(a, now);
  const result = currentDrillResult(t);
  const results = [
    ...(t.results ?? []),
    ...(result && result.seconds > 0 ? [result] : []),
  ];
  const ids = [...t.ids];
  ids[index] = id;
  return {
    ...t,
    ids,
    results,
    snapshots: {
      ...t.snapshots,
      [id]: snapshotDrill(drill),
    },
    remaining: t.duration,
    setClock: undefined,
    skippedWork: undefined,
    blockElapsed: 0,
    warningSent: false,
    finishSent: false,
    phase: "setup",
  };
}
export function recap(a: Active, now = Date.now()): History {
  const t = pause(a, now);
  const current = currentDrillResult(t);
  const omittedWork = t.skippedWork?.some((seconds) => seconds > 0);
  const results = [
    ...(t.results ?? []),
    ...(current && (current.seconds > 0 || omittedWork) ? [current] : []),
  ];
  const done = results.length
    ? creditedDrillCount(results, t.ids.length, Math.round(t.elapsed))
    : Math.min(t.ids.length, t.done);
  return {
    id: t.id,
    ...(t.achievementContext ? { achievementContext: t.achievementContext } : {}),
    ...(t.program ? { program: t.program } : {}),
    date: new Date(now).toISOString(),
    seconds: Math.round(t.elapsed),
    done,
    skipped: Math.min(
      results.length ? skippedDrillCount(results) : t.skipped,
      t.ids.length - done,
    ),
    total: t.ids.length,
    completed: done === t.ids.length,
    drills: results,
  };
}
export type TimerSignal = "warning" | "countdown" | "finish";
export function tickWithSignals(
  a: Active,
  now = Date.now(),
): { active: Active; signals: TimerSignal[] } {
  const next = tick(a, now);
  const signals: TimerSignal[] = [];
  if (!a.running) return { active: next, signals };
  const changedSegment = Boolean(
    a.setClock &&
    next.setClock &&
    (a.setClock.index !== next.setClock.index ||
      a.setClock.phase !== next.setClock.phase),
  );
  if (changedSegment) {
    signals.push("finish");
  }
  const remaining = next.setClock?.remaining ?? next.remaining;
  const before = Math.ceil(a.setClock?.remaining ?? a.remaining);
  const visible = Math.ceil(remaining);
  if (
    !changedSegment &&
    visible >= 1 &&
    visible <= 3 &&
    visible < before &&
    next.setClock?.phase !== "rest" &&
    remaining > 0
  ) {
    signals.push("countdown");
  }
  if (next.remaining <= 0 && !next.finishSent) {
    next.finishSent = true;
    signals.push("finish");
  }
  return { active: next, signals };
}
export function benchmarkDelta(first: number, last: number) {
  const value = last - first;
  return {
    value,
    direction: value > 0 ? "up" : value < 0 ? "down" : "same",
    label:
      value > 0
        ? `${value} more than first`
        : value < 0
          ? `${Math.abs(value)} fewer than first`
          : "Same as first",
  } as const;
}
export function time(seconds: number) {
  const n = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}

const profileKey = (profile: Profile) =>
  JSON.stringify({
    position: profile.position,
    goal: profile.goal,
    experience: profile.experience,
    days: [...profile.days].sort(),
    minutes: profile.minutes,
    gear: [...profile.gear].sort(),
    space: profile.space,
  });
export function preserveAgeRestriction(current: Profile, incoming: Profile): Profile {
  return current.ageBand === "under13" ? { ...incoming, ageBand: "under13" } : incoming;
}
/** Only the explicit age-correction editor uses this; ordinary edits keep their restriction. */
export function correctSavedAgeRange(data: AppData, ageBand: AgeBand): AppData {
  if (!ageBands.includes(ageBand) || data.profile.ageBand === ageBand) return data;
  return { ...data, profile: { ...data.profile, ageBand } };
}
export function updateTrainingProfile(
  data: AppData,
  profile: Profile,
  catalog: Drill[],
): AppData {
  profile = preserveAgeRestriction(data.profile, profile);
  if (data.profile.startingOverall !== undefined)
    profile = { ...profile, startingOverall: data.profile.startingOverall };
  if (data.profile.startingStats !== undefined)
    profile = { ...profile, startingStats: data.profile.startingStats };
  const changed = profileKey(data.profile) !== profileKey(profile);
  const keepPlan = !changed;
  const positionChanged = data.profile.position !== profile.position;
  return {
    ...data,
    profile,
    plan: keepPlan ? data.plan : matchPlan(catalog, profile),
    planCustomized: keepPlan ? data.planCustomized : false,
    ...(positionChanged ? resetPositionPlanOverrides(data, profile) : {}),
  };
}
/** A previous role's optional selection must not override the replacement plan. */
function resetPositionPlanOverrides(data: AppData, profile: Profile) {
  const role = profile.position?.toLowerCase();
  const pathId = data.trainingPreferences?.pathId;
  const incompatiblePath = pathId && pathId !== "weak-foot" && pathId !== role;
  return {
    ...(data.trainingProgram &&
    data.trainingProgram.id !== "weak-foot-4-week" &&
    data.trainingProgram.id !== `${role}-4-week`
      ? { trainingProgram: { ...data.trainingProgram, paused: true } }
      : {}),
    ...(incompatiblePath
      ? { trainingPreferences: { ...data.trainingPreferences!, pathId: undefined } }
      : {}),
  };
}
export function completeOnboarding(
  data: AppData,
  profile: Profile,
  matchedPlan: string[],
  replay = false,
): AppData {
  profile = preserveAgeRestriction(data.profile, profile);
  if (data.profile.startingOverall !== undefined)
    profile = { ...profile, startingOverall: data.profile.startingOverall };
  if (data.profile.startingStats !== undefined)
    profile = { ...profile, startingStats: data.profile.startingStats };
  const keepPlan =
    replay && data.onboarded && profileKey(data.profile) === profileKey(profile);
  return {
    ...data,
    profile,
    plan: keepPlan ? data.plan : matchedPlan,
    planCustomized: keepPlan ? data.planCustomized : false,
    onboarded: true,
    ...(data.profile.position !== profile.position
      ? resetPositionPlanOverrides(data, profile)
      : {}),
  };
}
