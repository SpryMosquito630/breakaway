import { normalizeHistoryCredit } from "./model";
import {
  getDrillDuration,
  type AppData,
  type Drill,
  type History,
  type Profile,
} from "./model";
import { localDateKey } from "./planning";
import { sessionMinutesToday } from "./sessionTime";
import { trainingPlanToday } from "./training";
import {
  programDefinition,
  programProgress,
  programWeekSetup,
  startTrainingProgram,
  type ProgramId,
} from "./trainingProgram";
import { latestTrainingHistory } from "./trainingChecklist";
import { scheduleForDate } from "./trainingSchedule";

const positionDetails: Record<string, { position: Profile["position"]; label: string }> =
  {
    GK: { position: "Goalkeeper", label: "Goalkeeper" },
    CB: { position: "Defender", label: "Centre back" },
    LB: { position: "Defender", label: "Left back" },
    RB: { position: "Defender", label: "Right back" },
    LWB: { position: "Defender", label: "Left wing back" },
    RWB: { position: "Defender", label: "Right wing back" },
    DM: { position: "Midfielder", label: "Defensive midfielder" },
    CM: { position: "Midfielder", label: "Central midfielder" },
    AM: { position: "Midfielder", label: "Attacking midfielder" },
    LM: { position: "Midfielder", label: "Left midfielder" },
    RM: { position: "Midfielder", label: "Right midfielder" },
    LW: { position: "Forward", label: "Left winger" },
    RW: { position: "Forward", label: "Right winger" },
    ST: { position: "Forward", label: "Striker" },
  };

/** A stale role from an earlier position never labels the current program. */
export function trainingPositionDetail(data: AppData): string | undefined {
  return [data.onboardingAnswers?.positionDetail, data.achievementPositionDetail].find(
    (detail) =>
      !!detail &&
      Object.hasOwn(positionDetails, detail) &&
      positionDetails[detail].position === data.profile.position,
  );
}

export function trainingPositionLabel(data: AppData): string {
  const detail = trainingPositionDetail(data);
  return detail ? positionDetails[detail].label : (data.profile.position ?? "Player");
}

export function positionProgramId(
  dataOrProfile: AppData | Profile,
): ProgramId | undefined {
  const profile = "profile" in dataOrProfile ? dataOrProfile.profile : dataOrProfile;
  switch (profile.position) {
    case "Goalkeeper":
      return "goalkeeper-4-week";
    case "Defender":
      return "defender-4-week";
    case "Midfielder":
      return "midfielder-4-week";
    case "Forward":
      return "forward-4-week";
    default:
      return undefined;
  }
}

export function trainingProgramTitle(data: AppData): string {
  const id = data.trainingProgram?.id;
  const label =
    id && id !== positionProgramId(data)
      ? programDefinition(id).name
      : trainingPositionLabel(data);
  return `${label} · 4-week program`;
}

/** Eligibility for an explicit start; saved practice remains untouched. */
export function canEnrollPositionProgram(data: AppData): boolean {
  return (
    !!positionProgramId(data) &&
    !data.active &&
    !data.trainingProgram &&
    !data.trainingPreferences?.pathId &&
    !data.customDrills?.length &&
    !data.planCustomized &&
    !(data.planCustomized === undefined && data.plan.length > 0)
  );
}

export function enrollPositionProgram(data: AppData, now = new Date()): AppData {
  if (!canEnrollPositionProgram(data)) return data;
  return startTrainingProgram(data, now, positionProgramId(data)!);
}

/** Adopt an ordinary legacy plan once, while a previously started session stays frozen. */
export function canAdoptLegacyPositionProgram(data: AppData): boolean {
  return (
    data.onboarded &&
    !data.positionProgramSetupHandled &&
    !data.active?.program &&
    canEnrollPositionProgram({ ...data, active: null })
  );
}

export function adoptLegacyPositionProgram(data: AppData, now = new Date()): AppData {
  if (!canAdoptLegacyPositionProgram(data)) return data;
  const enrolled = enrollPositionProgram({ ...data, active: null }, now);
  return {
    ...data,
    trainingProgram: enrolled.trainingProgram,
    positionProgramSetupHandled: true,
  };
}

/** First onboarding alone may enroll automatically; restored or used data cannot. */
export function canAutoEnrollPositionProgram(data: AppData, profile: Profile): boolean {
  return (
    !data.onboarded &&
    !data.positionProgramSetupHandled &&
    !data.history.length &&
    !data.benchmarks.length &&
    !data.assessments?.length &&
    !data.practiceNotes?.length &&
    !data.plan.length &&
    canEnrollPositionProgram({ ...data, profile })
  );
}

/** Local noon keeps all seven calendar dates stable over daylight-saving changes. */
export function currentTrainingWeek(now = new Date()): Date[] {
  const monday = now.getDate() - ((now.getDay() + 6) % 7);
  return Array.from(
    { length: 7 },
    (_, index) => new Date(now.getFullYear(), now.getMonth(), monday + index, 12),
  );
}

export type TrainingDayProjection = {
  kind: "today" | "past" | "upcoming";
  dateKey: string;
  planned: boolean;
  ids: string[];
  /** Planned seconds per drill block. Past days expose actual time through history. */
  duration: number;
  history: History[];
  warmup: boolean;
};

/** Read-only day preview. Calendar navigation never earns curriculum progress. */
export function projectTrainingDay(
  data: AppData,
  catalog: Drill[],
  date: Date,
  now = new Date(),
): TrainingDayProjection {
  const dateKey = localDateKey(date),
    today = localDateKey(now);
  const kind = dateKey < today ? "past" : dateKey > today ? "upcoming" : "today";
  const history = data.history
    .map(normalizeHistoryCredit)
    .filter(
      (entry) =>
        Date.parse(entry.date) <= now.getTime() &&
        localDateKey(new Date(entry.date)) === dateKey,
    );
  const planned = scheduleForDate(data, date, now).planned;
  if (kind === "past")
    return {
      kind,
      dateKey,
      planned,
      ids: history.flatMap((entry) => entry.drills?.map((result) => result.id) ?? []),
      duration: 0,
      history,
      warmup: false,
    };
  if (kind === "today" && data.active)
    return {
      kind,
      dateKey,
      planned,
      ids: [...data.active.ids],
      duration: data.active.duration,
      history,
      warmup: data.active.ids.length > 0,
    };
  if (kind === "today") {
    const saved = latestTrainingHistory(data, now);
    if (saved)
      return {
        kind,
        dateKey,
        planned,
        ids: saved.drills!.map((result) => result.id),
        duration: 0,
        history,
        warmup: false,
      };
  }
  if (!planned)
    return { kind, dateKey, planned, ids: [], duration: 0, history, warmup: false };
  const observed: AppData = {
    ...data,
    active: null,
    history: data.history.filter((entry) => Date.parse(entry.date) <= now.getTime()),
  };
  const progress = programProgress(observed, now);
  const ids =
    observed.trainingProgram &&
    !observed.trainingProgram.paused &&
    progress &&
    !progress.complete &&
    !observed.planCustomized
      ? programWeekSetup(observed, catalog, progress.week, date).map((slot) => slot.id)
      : trainingPlanToday({ ...observed, trainingProgram: undefined }, catalog, date);
  return {
    kind,
    dateKey,
    planned,
    ids,
    duration: ids.length
      ? getDrillDuration(sessionMinutesToday(observed, date), ids.length)
      : 0,
    history,
    warmup: ids.length > 0,
  };
}
