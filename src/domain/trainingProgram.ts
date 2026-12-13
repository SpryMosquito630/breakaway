import { normalizeHistoryCredit, creditedDrillCount } from "./model";
import { scheduleForDate } from "./trainingSchedule";
import {
  allowed,
  days,
  matchPlan,
  type AppData,
  type Drill,
  type Profile,
} from "./model";
import { localDateKey } from "./planning";

export const PROGRAM_ID = "midfielder-4-week" as const;
export type ProgramId =
  | "midfielder-4-week"
  | "defender-4-week"
  | "forward-4-week"
  | "goalkeeper-4-week"
  | "weak-foot-4-week";
export type ProgramTag = { id: ProgramId; startedAt: string; week: number };
type Checkpoint = { count: number; recordedAt: string };
export type TrainingProgram = {
  id: ProgramId;
  startedAt: string;
  baseline?: Checkpoint;
  retest?: Checkpoint;
  /** Saved progress remains available after switching to another position. */
  paused?: boolean;
};
// One authored pilot over the existing midfielder path, with solo equivalents.
export const programWeeks = [
  {
    title: "Control before release",
    goal: "Find a balanced first touch and a gentle pass with either foot.",
    ids: ["inside", "weak", "pass-angle"],
    rule: "Stop and settle after each sequence. Alternate the passing side; keep weaker-foot work on that foot.",
  },
  {
    title: "Open to the next pass",
    goal: "Receive sideways into space, then set a controlled passing angle.",
    ids: ["wall-open", "turn", "gate-pass"],
    rule: "Before each repetition, choose a left or right exit. Receive or turn toward it, pause in balance, then pass or reset.",
  },
  {
    title: "Look, receive, connect",
    goal: "Add an early look while keeping the next touch within one step.",
    ids: ["partner-first", "carry-scan", "partner"],
    rule: "Check the clear space before the feed or first touch. Name your chosen side aloud, then complete the movement at walking pace.",
  },
  {
    title: "Choose and repeat",
    goal: "Link the scan, first touch and release, then repeat the starting checkpoint.",
    ids: ["partner-first", "wall-open", "pass-angle"],
    rule: "Alternate left and right exits without an extra setup touch when comfortable. If balance or accuracy slips, restore the pause used in week one.",
  },
] as const;
export type ProgramWeek = {
  title: string;
  goal: string;
  ids: readonly string[];
  rule: string;
};
export type ProgramDefinition = {
  id: ProgramId;
  name: string;
  description: string;
  weeks: readonly ProgramWeek[];
};
export const trainingPrograms: readonly ProgramDefinition[] = [
  {
    id: PROGRAM_ID,
    name: "Midfielder",
    description: "Scan, receive and connect.",
    weeks: programWeeks,
  },
  {
    id: "defender-4-week",
    name: "Defender",
    description: "Receive away from pressure and release.",
    weeks: [
      {
        title: "Settle and release",
        goal: "Stop in balance before a gentle pass.",
        ids: ["inside", "pass-brake", "weak"],
        rule: "Settle the ball before every release. Alternate passing feet without increasing distance.",
      },
      {
        title: "Receive across",
        goal: "Open your body into a clear receiving side.",
        ids: ["wall-open", "receive-across", "pass-angle"],
        rule: "Choose the receiving side before the feed; keep the first touch within one step and pause before passing.",
      },
      {
        title: "Turn into space",
        goal: "Protect a close ball and find a clear exit.",
        ids: ["shield-turn", "turn", "carry-scan"],
        rule: "Choose your exit before moving. Turn at walking pace, then stop and check the next lane; no physical opponent.",
      },
      {
        title: "Receive and connect",
        goal: "Link your receiving touch to a controlled release.",
        ids: ["partner-first", "wall-open", "pass-angle"],
        rule: "Look toward the exit before the feed. Receive toward it and release gently; restore a pause if the first touch escapes.",
      },
    ],
  },
  {
    id: "forward-4-week",
    name: "Forward",
    description: "Close control, turns and a change of direction.",
    weeks: [
      {
        title: "Keep it close",
        goal: "Roll, stop and turn with the ball nearby.",
        ids: ["sole", "turn", "weak"],
        rule: "Stop after each movement and reset your stance. Keep every touch inside one step.",
      },
      {
        title: "Change direction",
        goal: "Use inside and outside surfaces to find an exit.",
        ids: ["inside-cut", "outside-cut", "inside-out"],
        rule: "Choose the turning side before two walking touches. Change direction, stop and switch feet next repetition.",
      },
      {
        title: "Look and carry",
        goal: "Find the next clear lane before carrying into it.",
        ids: ["carry-scan", "gates", "pass-angle"],
        rule: "Check the next lane before moving. Keep walking pace and stop before choosing again if the ball runs ahead.",
      },
      {
        title: "Turn and release",
        goal: "Join a controlled turn to a short pass.",
        ids: ["turn", "shield-turn", "gate-pass"],
        rule: "Name a clear exit, turn toward it, then take one controlled exit touch. Keep passes short and collect at walking pace.",
      },
    ],
  },
  {
    id: "goalkeeper-4-week",
    name: "Goalkeeper",
    description: "Grounded handling and controlled distribution.",
    weeks: [
      {
        title: "Balanced handling",
        goal: "Catch gentle self-tosses and settle the ball at your feet.",
        ids: ["keeper-hold", "pass-brake", "weak"],
        rule: "Stay grounded and reset in balance after every catch or foot contact. Use gentle self-tosses only; no shots or dives.",
      },
      {
        title: "Open your passing side",
        goal: "Receive across your body before passing.",
        ids: ["keeper-hold", "wall-open", "pass-angle"],
        rule: "Check your receiving side before the ball moves. Pause after the catch or receiving touch, then release gently.",
      },
      {
        title: "Find the receiver",
        goal: "Look up before a gentle roll or pass.",
        ids: ["keeper-roll", "wall", "weak"],
        rule: "Look at the receiver before each release. Keep distribution on the ground and reset before the next repetition.",
      },
      {
        title: "Handle and distribute",
        goal: "Repeat a balanced catch and deliberate distribution.",
        ids: ["keeper-hold", "keeper-roll", "wall-open"],
        rule: "Check the clear lane before each gentle release. Keep catches grounded and rolls short; restore the pause whenever balance slips.",
      },
    ],
  },
  {
    id: "weak-foot-4-week",
    name: "Weaker foot",
    description: "Practice the less comfortable foot with control.",
    weeks: [
      {
        title: "Find the contact",
        goal: "Guide and stop with your weaker foot.",
        ids: ["weak", "weak-roll", "pass-brake"],
        rule: "Use the weaker foot for the moving contact. Stop and walk around to reset rather than switching to the comfortable foot.",
      },
      {
        title: "Pull and change",
        goal: "Use the sole and inside of the same foot.",
        ids: ["weak-roll", "weak-v", "weak"],
        rule: "Keep each roll or V short. Stop under the weaker sole before resetting your stance.",
      },
      {
        title: "Choose a direction",
        goal: "Steer the ball to either side with the weaker foot.",
        ids: ["weak-cut", "weak-v", "push"],
        rule: "Choose a clear exit before the first weaker-foot touch. Move at walking pace and stop before choosing again.",
      },
      {
        title: "Set and release",
        goal: "Link a weaker-foot setup touch to a short pass.",
        ids: ["weak", "gate-pass", "wall-open"],
        rule: "Use the weaker foot for setup and release where the drill allows. Keep the same short distance; pause if accuracy slips.",
      },
    ],
  },
];
export function programDefinition(id?: string) {
  return trainingPrograms.find((program) => program.id === id) ?? trainingPrograms[0];
}
const alternatives: Record<string, string[]> = {
  "wall-open": ["receive-across", "pass-brake"],
  wall: ["pass-brake", "pass-angle"],
  gates: ["inside-cut", "outside-cut", "turn"],
  "keeper-roll": ["pass-brake", "pass-angle", "weak"],
  "gate-pass": ["pass-angle", "push"],
  "partner-first": ["receive-across", "inside"],
  "carry-scan": ["shield-turn", "turn", "outside-cut"],
  partner: ["pass-brake", "push"],
};
export const checkpointInstructions =
  "Use the same ball, shoes, surface and clear small area for both checks. After a gentle warm-up, start the built-in 30-second check. Count controlled inside-foot touches between your feet; count each contact once, pause the count when the ball escapes, and reset without rushing. Record one comfortable attempt. This is a personal practice check, not a rating or a race. Stop if you feel pain or unwell.";
const validDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
export function sanitizeProgramTag(value: unknown): ProgramTag | undefined {
  if (!value || typeof value !== "object") return;
  const tag = value as ProgramTag;
  if (
    trainingPrograms.some((p) => p.id === tag.id) &&
    validDate(tag.startedAt) &&
    Number.isInteger(tag.week) &&
    tag.week >= 0 &&
    tag.week < 4
  )
    return { id: tag.id, startedAt: tag.startedAt, week: tag.week };
}
export function sanitizeTrainingProgram(value: unknown): TrainingProgram | undefined {
  if (!value || typeof value !== "object") return;
  const raw = value as TrainingProgram;
  if (!trainingPrograms.some((p) => p.id === raw.id) || !validDate(raw.startedAt)) return;
  const checkpoint = (v?: Checkpoint): Checkpoint | undefined =>
    v &&
    Number.isInteger(v.count) &&
    v.count >= 0 &&
    v.count <= 999 &&
    validDate(v.recordedAt) &&
    Date.parse(v.recordedAt) >= Date.parse(raw.startedAt)
      ? { count: v.count, recordedAt: v.recordedAt }
      : undefined;
  const baseline = checkpoint(raw.baseline);
  const retest = checkpoint(raw.retest);
  return {
    id: raw.id,
    startedAt: raw.startedAt,
    ...(baseline ? { baseline } : {}),
    ...(baseline && retest ? { retest } : {}),
    ...(raw.paused === true ? { paused: true } : {}),
  };
}
export function programMatchesPosition(id: ProgramId, profile: Profile) {
  return id === "weak-foot-4-week" || id === `${profile.position?.toLowerCase()}-4-week`;
}
/** Only an explicit confirmation may discard the paused attempt it displayed. */
export function discardPausedTrainingProgram(
  data: AppData,
  expected: TrainingProgram,
): AppData {
  const revision = (program?: TrainingProgram) =>
    JSON.stringify([
      program?.id,
      program?.startedAt,
      program?.paused,
      program?.baseline?.count,
      program?.baseline?.recordedAt,
      program?.retest?.count,
      program?.retest?.recordedAt,
    ]);
  if (
    data.active ||
    !expected.paused ||
    !data.trainingProgram?.paused ||
    revision(data.trainingProgram) !== revision(expected)
  )
    return data;
  return { ...data, trainingProgram: undefined, positionProgramSetupHandled: true };
}
export function startTrainingProgram(
  data: AppData,
  now = new Date(),
  id: ProgramId = PROGRAM_ID,
  restart = false,
): AppData {
  if (data.active) return data;
  if (data.trainingProgram?.id === id && data.trainingProgram.paused && !restart) {
    if (!programMatchesPosition(id, data.profile)) return data;
    const { paused: _, ...saved } = data.trainingProgram;
    return { ...data, trainingProgram: saved };
  }
  return { ...data, trainingProgram: { id, startedAt: now.toISOString() } };
}
const calendarNumber = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
export function programProgress(data: AppData, now = new Date()) {
  const program = data.trainingProgram;
  if (!program) return undefined;
  const elapsed = Math.max(
    0,
    calendarNumber(now) - calendarNumber(new Date(program.startedAt)),
  );
  const counts = programDefinition(program.id).weeks.map(
    (_, week) =>
      new Set(
        data.history
          .map(normalizeHistoryCredit)
          .filter(
            (h) =>
              h.program?.id === program.id &&
              h.program.startedAt === program.startedAt &&
              h.program.week === week &&
              h.completed &&
              h.seconds > 0 &&
              creditedDrillCount(h.drills ?? [], h.total, h.seconds) === h.total &&
              Date.parse(h.date) >= Date.parse(program.startedAt) &&
              Date.parse(h.date) <= now.getTime(),
          )
          .map((h) => localDateKey(new Date(h.date))),
      ).size,
  );
  let week = 0;
  while (week < 3 && program.baseline && counts[week] >= 2 && elapsed >= (week + 1) * 7)
    week++;
  return {
    week,
    counts,
    complete: week === 3 && counts[3] >= 2 && !!program.baseline && !!program.retest,
    readyForRetest: week === 3 && counts[3] >= 2,
    elapsed,
  };
}
/** Keep existing training days. Extra days remain optional; never prescribe catch-up. */
export function programSchedule(data: AppData) {
  return days.filter(
    (day) =>
      data.profile.days.includes(day) &&
      !data.trainingPreferences?.matchDays.includes(day),
  );
}
export function programDrillIds(data: AppData, catalog: Drill[], now = new Date()) {
  if (data.trainingProgram?.paused) return undefined;
  const progress = programProgress(data, now);
  if (!progress || progress.complete || data.planCustomized) return undefined;
  return programWeekSetup(data, catalog, progress.week, now).map((slot) => slot.id);
}
export function programWeekSetup(
  data: AppData,
  catalog: Drill[],
  week: number,
  now = new Date(),
) {
  const profile =
    data.dailyReadiness?.date === localDateKey(now)
      ? {
          ...data.profile,
          gear: data.dailyReadiness.gear,
          space: data.dailyReadiness.space ?? data.profile.space,
        }
      : data.profile;
  const requested = programDefinition(data.trainingProgram?.id).weeks[week]?.ids ?? [];
  const reserved = new Set(
    requested.filter((id) => catalog.some((d) => d.id === id && allowed(d, profile))),
  );
  const slots: { requestedId: string; id: string; focus?: true }[] = [];
  for (const id of requested) {
    const match = [id, ...(alternatives[id] ?? [])].find(
      (candidate) =>
        !slots.some((slot) => slot.id === candidate) &&
        (candidate === id || !reserved.has(candidate)) &&
        catalog.some((d) => d.id === candidate && allowed(d, profile)),
    );
    if (match) slots.push({ requestedId: id, id: match });
  }
  const rolePrograms: Partial<Record<NonNullable<Profile["position"]>, ProgramId>> = {
    Goalkeeper: "goalkeeper-4-week",
    Defender: "defender-4-week",
    Midfielder: "midfielder-4-week",
    Forward: "forward-4-week",
  };
  // A position program supports the player's chosen focus alongside its weekly
  // role work. An explicitly chosen different program keeps its own curriculum.
  if (
    !data.planCustomized &&
    profile.position &&
    data.trainingProgram?.id === rolePrograms[profile.position] &&
    !slots.some((slot) => catalog.find((d) => d.id === slot.id)?.skill === profile.goal)
  ) {
    const focusId = matchPlan(catalog, profile).find(
      (id) => catalog.find((d) => d.id === id)?.skill === profile.goal,
    );
    if (focusId) {
      const index = Math.max(0, slots.length - 1);
      slots[index] = {
        requestedId: slots[index]?.requestedId ?? focusId,
        id: focusId,
        focus: true,
      };
    }
  }
  return slots;
}

export function programCatalog(data: AppData, catalog: Drill[], now = new Date()) {
  if (data.trainingProgram?.paused) return catalog;
  const progress = programProgress(data, now);
  if (!progress || progress.complete || data.planCustomized) return catalog;
  const slots = programWeekSetup(data, catalog, progress.week, now);
  // Added focus work follows its own authored stages. Applying a turn/passing
  // week's extra movement rule could contradict a finishing preparation drill.
  const selectedIds = new Set(slots.filter((slot) => !slot.focus).map((slot) => slot.id));
  // Only session-assigned drills receive weekly guidance; keep earned difficulty.
  return catalog.map((d) => {
    if (!selectedIds.has(d.id)) return d;
    const variant = d.variants?.find((v) => v.difficulty === (d.difficulty ?? 1));
    return {
      ...d,
      ...variant,
      steps: [
        ...(variant?.steps ?? d.steps),
        `Program week ${progress.week + 1}: ${programDefinition(data.trainingProgram?.id).weeks[progress.week].rule}`,
      ],
    };
  });
}
export function programTagForToday(
  data: AppData,
  now = new Date(),
): ProgramTag | undefined {
  const progress = programProgress(data, now);
  const day = days[(now.getDay() + 6) % 7];
  const low =
    data.dailyReadiness?.date === localDateKey(now) &&
    data.dailyReadiness.energy === "Low";
  if (
    data.trainingProgram?.paused ||
    !progress ||
    progress.complete ||
    data.planCustomized ||
    low ||
    !scheduleForDate(data, now).planned
  )
    return;
  return {
    id: data.trainingProgram!.id,
    startedAt: data.trainingProgram!.startedAt,
    week: progress.week,
  };
}
export function saveProgramCheckpoint(
  data: AppData,
  count: number,
  now = new Date(),
): AppData {
  const program = data.trainingProgram,
    progress = programProgress(data, now);
  if (
    !program ||
    program.paused ||
    data.active ||
    !Number.isInteger(count) ||
    count < 0 ||
    count > 999
  )
    return data;
  if (program.retest || (program.baseline && !progress?.readyForRetest)) return data;
  const key = program.baseline ? "retest" : "baseline";
  return {
    ...data,
    trainingProgram: { ...program, [key]: { count, recordedAt: now.toISOString() } },
  };
}
