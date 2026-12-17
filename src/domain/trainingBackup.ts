import { type AppData, type Drill, preserveAgeRestriction } from "./model";
import { restoreAppData } from "./storage";
import { drills } from "../data/drills";
import {
  restoreAchievementTrackLedger,
  type AchievementTrackLedger,
} from "../social/achievementTrackLedger";

export const MAX_TRAINING_BACKUP_CHARS = 5 * 1024 * 1024;
const keys = [
  "version",
  "onboarded",
  "profile",
  "plan",
  "planCustomized",
  "history",
  "benchmarks",
  "assessments",
  "customDrills",
  "favorites",
  "playlists",
  "trainingPreferences",
  "trainingProgram",
  "positionProgramSetupHandled",
  "practiceNotes",
  "achievementPositionDetail",
] as const;

/** Unknown nested fields from old or imported saves never cross the portable boundary. */
function portableData(data: AppData): AppData {
  const pick = (value: object, fields: string[]) =>
    Object.fromEntries(
      fields
        .filter((key) => Object.hasOwn(value, key))
        .map((key) => [key, (value as Record<string, unknown>)[key]]),
    );
  return {
    ...data,
    profile: pick(data.profile, [
      "ageBand",
      "position",
      "goal",
      "experience",
      "startingOverall",
      "startingStats",
      "days",
      "minutes",
      "gear",
      "space",
    ]) as AppData["profile"],
    history: data.history.map((row) => ({
      ...pick(row, [
        "program",
        "id",
        "date",
        "seconds",
        "done",
        "skipped",
        "total",
        "completed",
        "effort",
        "achievementContext",
      ]),
      ...(row.drills
        ? {
            drills: row.drills.map((result) =>
              pick(result, [
                "id",
                "version",
                "difficulty",
                "status",
                "seconds",
                "slot",
                "legacyPartial",
                "fullDrill",
                "recordedAt",
              ]),
            ),
          }
        : {}),
    })) as AppData["history"],
    benchmarks: data.benchmarks.map((row) =>
      pick(row, ["id", "date", "count"]),
    ) as AppData["benchmarks"],
  };
}

/** A portable training file, never a credential, recording or live-session export. */
export function trainingBackup(
  data: AppData,
  now = new Date(),
  achievementProgress?: AchievementTrackLedger,
) {
  const progress = achievementProgress ?? data.achievementProgress;
  const positionDetail =
    data.onboardingAnswers?.positionDetail ?? data.achievementPositionDetail;
  data = portableData(
    restoreAppData(
      JSON.stringify({ ...data, achievementPositionDetail: positionDetail }),
      drills,
    ),
  );
  const training: Record<string, unknown> = { active: null };
  for (const key of keys) if (data[key] !== undefined) training[key] = data[key];
  return JSON.stringify(
    {
      format: "breakaway-training",
      version: 1,
      exportedAt: now.toISOString(),
      training,
      ...(progress
        ? { achievementProgress: restoreAchievementTrackLedger(progress, now) }
        : {}),
    },
    null,
    2,
  );
}
export function readTrainingBackup(raw: string, catalog: Drill[], current?: AppData) {
  if (raw.length > MAX_TRAINING_BACKUP_CHARS)
    throw Error("Choose a training backup under 5 MB.");
  let envelope: any;
  try {
    envelope = JSON.parse(raw);
  } catch {
    throw Error("This file is not valid JSON.");
  }
  if (
    envelope?.format !== "breakaway-training" ||
    envelope?.version !== 1 ||
    !envelope.training ||
    typeof envelope.training !== "object" ||
    Array.isArray(envelope.training)
  )
    throw Error("Choose a Breakaway training backup, version 1.");
  const safe: Record<string, unknown> = { active: null };
  for (const key of keys)
    if (Object.hasOwn(envelope.training, key)) safe[key] = envelope.training[key];
  const data = portableData(restoreAppData(JSON.stringify(safe), catalog));
  if (envelope.achievementProgress)
    data.achievementProgress = restoreAchievementTrackLedger(
      envelope.achievementProgress,
    );
  if (!data.onboarded)
    throw Error(
      "The backup has incomplete training preferences. Your current training is unchanged.",
    );
  if (current) data.profile = preserveAgeRestriction(current.profile, data.profile);
  // Restore never resumes a timer or imports notification/background permissions.
  data.active = null;
  data.backgroundPractice = false;
  return data;
}
export function trainingBackupSummary(data: AppData) {
  return {
    sessions: data.history.length,
    tests: data.assessments?.length ?? 0,
    touchChecks: data.benchmarks.length,
    customDrills: data.customDrills?.length ?? 0,
  };
}
