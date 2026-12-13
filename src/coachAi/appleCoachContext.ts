import {
  allowed,
  recommendedForPosition,
  type AppData,
  type Drill,
} from "../domain/model";
import { profileForToday } from "../domain/training";
import { projectTrainingDay } from "../domain/trainingWeekPlan";
import { trainingChecklist } from "../domain/trainingChecklist";
import { scheduleForDate } from "../domain/trainingSchedule";
import {
  helpAreaLabels,
  obstacleLabels,
  sanitizeTrainingNeeds,
} from "../domain/trainingNeeds";
import type { Locale } from "../i18n/catalog";
import { presentDrill } from "../i18n/presentDrill";
import type { ChatTurn } from "./conversation";
import { utf8Bytes } from "./memory";

/** Deliberate allowlist: no identity, body data, age, location, club or saved history. */
export function appleCoachContext(
  data: AppData,
  catalog: Drill[],
  turns: ChatTurn[],
  currentId: number,
  locale: Locale,
  now = new Date(),
) {
  const needs = sanitizeTrainingNeeds(data.onboardingAnswers ?? {});
  const profile = profileForToday(data, now);
  const day = projectTrainingDay(data, catalog, now, now);
  const schedule = scheduleForDate(data, now, now);
  const checklist = trainingChecklist(data, day.ids, now);
  const nextId =
    checklist.nextIndex === undefined
      ? undefined
      : checklist.rows[checklist.nextIndex]?.id;
  const eligible = catalog.filter(
    (drill) => allowed(drill, profile) && recommendedForPosition(drill, profile),
  );
  const planned = day.ids
    .map((id) => catalog.find((drill) => drill.id === id))
    .filter((drill): drill is Drill => !!drill && allowed(drill, profile));
  const candidates = [
    ...planned,
    ...eligible
      .filter((drill) => !day.ids.includes(drill.id))
      .sort(
        (a, b) => Number(b.skill === profile.goal) - Number(a.skill === profile.goal),
      ),
  ];
  // Include the actionable drill first if the full plan does not fit the small model budget.
  const ordered = [...candidates].sort(
    (a, b) => Number(b.id === nextId) - Number(a.id === nextId),
  );
  const context = {
    language: locale === "es" ? "Spanish" : "English",
    position: data.profile.position ?? "Still exploring",
    focus: data.profile.goal,
    experience: data.profile.experience.slice(0, 80),
    minutes: profile.minutes,
    space: profile.space.slice(0, 80),
    gear: profile.gear.slice(0, 8).map((item) => item.slice(0, 40)),
    selfReportedHelp: (needs.helpAreas ?? []).map((id) => helpAreaLabels[id]),
    priority: needs.priority ? helpAreaLabels[needs.priority] : undefined,
    selfReportedObstacles: (needs.obstacles ?? []).map((id) => obstacleLabels[id]),
    today: {
      scheduledTraining: schedule.planned,
      matchDay: schedule.match,
      session: data.active ? "active" : checklist.history ? "saved" : "notStarted",
      orderedDrills: checklist.rows
        .slice(0, 8)
        .filter((row) => catalog.some((drill) => drill.id === row.id))
        .map((row) => ({ id: row.id, status: row.status })),
      nextDrillId: nextId,
    },
    drills: [] as Array<{
      id: string;
      name: string;
      cue: string;
      steps: string[];
      tip: string;
    }>,
    recentConversation: [] as Array<{ question: string; answer: string }>,
  };
  for (const drill of ordered) {
    if (context.drills.length >= 3) break;
    const frozen = data.active?.snapshots?.[drill.id];
    const actual: Drill = frozen
      ? {
          ...drill,
          ...frozen,
          difficulty:
            frozen.difficulty === 1 || frozen.difficulty === 2 || frozen.difficulty === 3
              ? frozen.difficulty
              : drill.difficulty,
        }
      : drill;
    const text = presentDrill(actual, locale);
    const row = {
      id: drill.id,
      name: text.name,
      cue: text.cue,
      steps: text.steps,
      tip: text.tip,
    };
    const candidate = {
      ...context,
      drills: [...context.drills, row],
    };
    // Leave room for a short follow-up exchange; never truncate drill instructions.
    if (utf8Bytes(JSON.stringify(candidate)) <= 3000) Object.assign(context, candidate);
  }
  const previousIndex = turns.findIndex((turn) => turn.id === currentId);
  const previous = previousIndex < 0 ? turns : turns.slice(0, previousIndex);
  for (const turn of previous
    .filter((turn) => turn.status === "complete" && turn.answer?.source === "apple")
    .slice(-2)
    .reverse()) {
    const row = { question: turn.question, answer: turn.answer!.reply };
    const recentConversation = [row, ...context.recentConversation];
    if (utf8Bytes(JSON.stringify({ ...context, recentConversation })) <= 3600)
      context.recentConversation = recentConversation;
  }
  return {
    instructions: JSON.stringify(context),
    drillIds: context.drills.map((drill) => drill.id),
    allowDrillActions: schedule.planned && !checklist.history,
  };
}

/** Attach a real catalog reference only when the answer explicitly names it. */
export function appleCoachDrillReferences(
  text: string,
  includedIds: string[],
  catalog: Drill[],
  locale: Locale,
) {
  const normalized = text.toLocaleLowerCase();
  // A caution that names a drill is not an invitation to start it.
  if (/\b(do not|don[’']t|avoid|skip|no hagas|evita|no practiques)\b/i.test(normalized))
    return [];
  return includedIds.filter((id) => {
    const drill = catalog.find((row) => row.id === id);
    return (
      drill && normalized.includes(presentDrill(drill, locale).name.toLocaleLowerCase())
    );
  });
}
