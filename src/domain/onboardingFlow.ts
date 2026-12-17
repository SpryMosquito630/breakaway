import { onboardingAccountRequired } from "./onboardingAccount";
import {
  type AppData,
  type Drill,
  allowed,
  recommendedForPosition,
  completeOnboarding,
  matchPlan,
} from "./model";
import { type OnboardingDraft, profileFromDraft } from "./onboarding";
import {
  experienceStartingRatings,
  onboardingStartingOverall,
  onboardingStartingStats,
} from "./playerCardRatings";
import { playerStyles, playerStylesForPosition, pitchPositions } from "./playerStyles";
import { canAutoEnrollPositionProgram, enrollPositionProgram } from "./trainingWeekPlan";
import {
  sanitizeTrainingNeeds,
  supportedGoalForPriority,
  type TrainingNeedAnswers,
} from "./trainingNeeds";
export { playerStyles } from "./playerStyles";

/** On-device setup answers; experience chooses a game starting value, never a measured skill rating. */
export type OnboardingAnswers = TrainingNeedAnswers & {
  frequency?: string;
  club?: string;
  clubName?: string;
  level?: string;
  commitment?: string;
  ambition?: string;
  tracking?: string;
  blocker?: string;
  motivation?: string;
  playstyle?: string;
  positionDetail?: string;
  positionMarker?: "CB-L" | "CB-R";
  bodyGoal?: string;
  consistency?: string;
  name?: string;
  trainingLocation?: string;
  heightCm?: number;
  weightKg?: number;
  aspirations?: string[];
  diet?: string;
  foodSource?: string;
  years?: string;
  playingLevel?: (typeof experienceStartingRatings)[number]["level"];
  allergies?: string[];
  snapshotStyle?: string;
  week?: Partial<Record<string, { activity: string; time?: string }>>;
};
export type FlowDraft = OnboardingDraft & { answers?: OnboardingAnswers };
export const equipmentChoices = ["markers", "wall", "partner"] as const;
export type EquipmentChoice = (typeof equipmentChoices)[number] | "ball";

/** Every setup includes a ball; gear stores only extras. Undefined means no answer. */
export function toggleEquipment(
  gear: FlowDraft["gear"],
  choice: EquipmentChoice,
): FlowDraft["gear"] {
  if (choice === "ball") return gear === undefined ? [] : undefined;
  const next = gear?.includes(choice)
    ? gear.filter((item) => item !== choice)
    : [...(gear ?? []), choice];
  return next;
}

export function pitchMarkerSelected(
  answers: Pick<OnboardingAnswers, "positionDetail" | "positionMarker">,
  short: string,
  x: number,
) {
  return (
    answers.positionDetail === short &&
    (short !== "CB" || (answers.positionMarker ?? "CB-L") === (x < 50 ? "CB-L" : "CB-R"))
  );
}
export const trainingLocations = [
  { label: "Backyard / small space", space: "Small space" },
  { label: "Park or field", space: "Open space" },
  { label: "I have access to a full pitch", space: "Open space" },
  { label: "Indoor / garage", space: "Small space" },
] as const;

/** A place describes room, never equipment. Retain only gear already known. */
export function trainingSetupForLocation(
  location: string,
  knownGear?: OnboardingDraft["gear"],
): Pick<FlowDraft, "space" | "gear" | "answers"> | null {
  const choice = trainingLocations.find((item) => item.label === location);
  return choice
    ? {
        space: choice.space,
        gear: knownGear ? [...knownGear] : undefined,
        answers: { trainingLocation: choice.label },
      }
    : null;
}

export const answerOptions = {
  frequency: [
    "Daily",
    "A few times a week",
    "Once a week or less",
    "I’m just getting started",
  ],
  club: [
    "Yes, a professional / pro academy",
    "Yes, a grassroots or amateur club",
    "Yes, a school or college team",
    "No, I play casually / with friends",
  ],
  level: ["Academy", "College", "Semi-pro", "Professional", "Amateur"],
  commitment: ["Steady", "Serious", "All in"],
  ambition: [
    "Make the starting lineup",
    "Improve my technique",
    "Get stronger & faster",
    "Impress scouts / coaches",
  ],
  tracking: ["Yes, consistently", "Occasionally", "I’ve tried, but stopped", "Never"],
  blocker: [
    "It takes too long",
    "I forget after the session",
    "I lose motivation",
    "I don’t see the point",
  ],
  motivation: [
    "Improve my technical skills",
    "Get faster and fitter",
    "Reach a higher level / get scouted",
    "Stay consistent and enjoy the game",
  ],
  playstyle: playerStyles.map((player) => player.name),
  bodyGoal: ["Build strength", "Practice steadily", "Prioritize recovery"],
  consistency: [
    "I train hard every week",
    "Depends on the week",
    "Struggling to stay consistent",
    "Just getting started",
  ],
  diet: ["I eat everything", "Halal", "Kosher", "Vegetarian", "Vegan", "Pescatarian"],
  foodSource: [
    "I cook at home",
    "Limited — microwave or kettle",
    "Mostly eating out or takeaway",
    "Mostly at the club or ground",
  ],
  years: ["Less than 1 year", "1–2 years", "2–5 years", "5+ years"],
  playingLevel: experienceStartingRatings.map((choice) => choice.level),
} as const;
export const allergyOptions = [
  "Milk / dairy",
  "Eggs",
  "Peanuts",
  "Tree nuts",
  "Gluten / wheat",
  "Fish",
  "Shellfish",
  "None of these",
];
export const weekActivities = ["Rest", "Team training", "Match", "Other training"];
export const snapshotStyles = ["Forest", "Volt", "Slate", "Plum", "Blue"];
export const aspirations = [
  "Become faster on the pitch",
  "Build strength & win duels",
  "Master ball control & technique",
  "Improve game IQ & decision making",
  "Increase stamina & fitness",
  "Build confidence on the ball",
  "Play at a higher level",
];
const legacyFlowSteps = [
  "welcome",
  "intro",
  "frequency",
  "club",
  "clubName",
  "level",
  "commitment",
  "ambition",
  "tracking",
  "blocker",
  "motivation",
  "focus",
  "equipment",
  "position",
  "positionConfirm",
  "playstyle",
  "experience",
  "measurements",
  "bodyGoal",
  "planComparison",
  "consistency",
  "notifications",
  "comparison",
  "brief",
  "identity",
  "days",
  "schedule",
  "duration",
  "space",
  "aspirations",
  "diet",
  "allergies",
  "foodSource",
  "assessment",
  "strengths",
  "growth",
  "snapshot",
  "fuel",
  "plan",
] as const;
// Legacy identifiers remain readable for persisted reflections and old replay data.
export type FlowStep =
  | (typeof legacyFlowSteps)[number]
  | "beforeStart"
  | "name"
  | "priority"
  | "obstacles"
  | "makingPlan"
  | "trainingLocation"
  | "account";
export const flowSteps: readonly FlowStep[] = [
  "welcome",
  "name",
  "focus",
  "priority",
  "obstacles",
  "position",
  "playstyle",
  "experience",
  "trainingLocation",
  "equipment",
  "days",
  "identity",
  "measurements",
  "makingPlan",
  "plan",
  "account",
  "beforeStart",
];

/** A single explicit help choice already answers the priority question. */
export function flowStepsForDraft(draft: FlowDraft, replay = false): readonly FlowStep[] {
  return flowSteps.filter(
    (step) =>
      !(
        step === "priority" &&
        sanitizeTrainingNeeds(draft.answers ?? {}).helpAreas?.length === 1
      ) && !(step === "account" && !onboardingAccountRequired(draft.ageBand, replay)),
  );
}

/** Keep canonical scene indexes stable while omitting conditional questions. */
export function adjacentFlowStepIndex(
  index: number,
  draft: FlowDraft,
  direction: 1 | -1,
  replay = false,
): number {
  const active = flowStepsForDraft(draft, replay);
  let next = index + direction;
  while (
    next > 0 &&
    next < flowSteps.length - 1 &&
    (!active.includes(flowSteps[next]) ||
      (direction === -1 && flowSteps[next] === "makingPlan"))
  )
    next += direction;
  return Math.max(0, Math.min(flowSteps.length - 1, next));
}

/** Explicit discrete answers advance; browsing, text, wheels and merged forms retain Continue. */
export const autoAdvanceSteps: readonly FlowStep[] = [
  "position",
  "experience",
  "trainingLocation",
  "identity",
];

/** Required training setup has no broad skip; reminders/card styling stay optional inline. */
export const referenceSecondaryActions: Partial<Record<FlowStep, string>> = {};
export function secondaryActionForStep(step: FlowStep): string | null {
  return referenceSecondaryActions[step] ?? null;
}
export function sanitizeOnboardingAnswers(raw: unknown): OnboardingAnswers | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const value = raw as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  Object.assign(result, sanitizeTrainingNeeds(value));
  for (const [key, options] of Object.entries(answerOptions))
    if (
      typeof value[key] === "string" &&
      (options as readonly string[]).includes(value[key] as string)
    )
      result[key] = value[key];
  for (const key of ["name", "clubName"] as const)
    if (typeof value[key] === "string") {
      const text = value[key]
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .slice(0, key === "name" ? 40 : 80);
      if (text) result[key] = text;
    }
  if (
    typeof value.positionDetail === "string" &&
    (pitchPositions as readonly string[]).includes(value.positionDetail)
  )
    result.positionDetail = value.positionDetail;
  if (
    result.positionDetail === "CB" &&
    ["CB-L", "CB-R"].includes(value.positionMarker as string)
  )
    result.positionMarker = value.positionMarker as "CB-L" | "CB-R";
  for (const [key, min, max] of [
    ["heightCm", 80, 240],
    ["weightKg", 15, 200],
  ] as const)
    if (
      typeof value[key] === "number" &&
      Number.isFinite(value[key]) &&
      value[key] >= min &&
      value[key] <= max
    )
      result[key] = Math.round(value[key] * 10) / 10;
  if (trainingLocations.some((location) => location.label === value.trainingLocation))
    result.trainingLocation = value.trainingLocation;
  const chosenAspirations = value.aspirations;
  if (Array.isArray(chosenAspirations))
    result.aspirations = aspirations.filter((a) => chosenAspirations.includes(a));
  if (Array.isArray(value.allergies))
    result.allergies = allergyOptions.filter((a) =>
      (value.allergies as unknown[]).includes(a),
    );
  if (
    typeof value.snapshotStyle === "string" &&
    snapshotStyles.includes(value.snapshotStyle)
  )
    result.snapshotStyle = value.snapshotStyle;
  if (value.week && typeof value.week === "object" && !Array.isArray(value.week)) {
    const week: NonNullable<OnboardingAnswers["week"]> = {};
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
      const entry = (value.week as Record<string, unknown>)[day];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const row = entry as Record<string, unknown>;
      if (typeof row.activity !== "string" || !weekActivities.includes(row.activity))
        continue;
      week[day] = { activity: row.activity };
      if (typeof row.time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time))
        week[day]!.time = row.time;
    }
    if (Object.keys(week).length) result.week = week;
  }
  return Object.keys(result).length ? (result as OnboardingAnswers) : undefined;
}
/** Position and detail changes invalidate only an incompatible temporary inspiration. */
export function patchFlowDraft(draft: FlowDraft, patch: Partial<FlowDraft>): FlowDraft {
  const next = {
    ...draft,
    ...patch,
    ...(patch.answers ? { answers: { ...draft.answers, ...patch.answers } } : {}),
  };
  if (
    patch.answers &&
    ["helpAreas", "priority", "obstacles"].some((key) => key in patch.answers!)
  ) {
    const previousPriority = draft.answers?.priority;
    let needs = sanitizeTrainingNeeds(next.answers ?? {});
    if (patch.answers.helpAreas) {
      const areas = needs.helpAreas ?? [];
      const previousAreas = sanitizeTrainingNeeds(draft.answers ?? {}).helpAreas;
      // A sole choice is sufficient. Adding alternatives reopens the explicit choice.
      const priority =
        areas.length === 1
          ? areas[0]
          : previousAreas?.length === 1 && !("priority" in patch.answers)
            ? undefined
            : needs.priority;
      needs = sanitizeTrainingNeeds({ ...next.answers, priority });
    }
    if (needs.priority !== previousPriority) delete needs.obstacles;
    next.answers = {
      ...next.answers,
      helpAreas: needs.helpAreas,
      priority: needs.priority,
      obstacles: needs.obstacles,
    };
    next.goal = supportedGoalForPriority(needs.priority) ?? undefined;
  }
  if (
    next.position !== draft.position &&
    patch.answers?.positionDetail === undefined &&
    next.answers
  ) {
    const { positionDetail: _discarded, ...answers } = next.answers;
    next.answers = answers;
  }
  if (
    next.position !== draft.position ||
    next.answers?.positionDetail !== draft.answers?.positionDetail
  ) {
    const compatible = playerStylesForPosition(
      next.position,
      next.answers?.positionDetail,
    ).some((player) => player.name === next.answers?.playstyle);
    if (!compatible && next.answers?.playstyle) {
      const { playstyle: _discarded, ...answers } = next.answers;
      next.answers = answers;
    }
  }
  return next;
}
/** A requested focus must have a real drill that fits the player's setup. */
export function hasEligiblePriorityDrill(d: FlowDraft, catalog: Drill[]): boolean {
  const goal = supportedGoalForPriority(d.answers?.priority);
  if (!goal) return false;
  const profile = {
    ...d,
    goal,
    experience: d.experience ?? "New to training",
    days: d.days ?? [],
    minutes: d.minutes ?? 15,
    gear: d.gear ?? [],
    space: d.space ?? "Small space",
  };
  return catalog.some(
    (drill) =>
      drill.skill === goal &&
      allowed(drill, profile) &&
      recommendedForPosition(drill, profile),
  );
}

export function isFlowStepReady(
  d: FlowDraft,
  step: FlowStep,
  catalog?: Drill[],
): boolean {
  switch (step) {
    case "account":
      return false; // A verified session is checked separately; a draft never proves auth.
    case "name":
      return true; // A nickname is optional and never substitutes for the age choice.
    case "identity":
      return ["under13", "13to17", "adult"].includes(d.ageBand ?? "");
    case "position":
      return !!d.position;
    case "playstyle":
      return playerStylesForPosition(d.position, d.answers?.positionDetail).some(
        (player) => player.name === d.answers?.playstyle,
      );
    case "focus":
      return !!sanitizeTrainingNeeds(d.answers ?? {}).helpAreas?.length;
    case "priority":
      return !!sanitizeTrainingNeeds(d.answers ?? {}).priority;
    case "obstacles":
      return !!sanitizeTrainingNeeds(d.answers ?? {}).obstacles?.length;
    case "experience":
      return ["New to training", "Some experience"].includes(d.experience ?? "");
    case "days":
      return !!d.days?.length && [15, 20, 30].includes(d.minutes ?? 0);
    case "duration":
      return [15, 20, 30].includes(d.minutes ?? 0);
    case "space":
      return ["Small space", "Open space"].includes(d.space ?? "");
    case "trainingLocation":
      return trainingLocations.some(
        (location) =>
          location.label === d.answers?.trainingLocation && location.space === d.space,
      );
    case "equipment":
      return (
        Array.isArray(d.gear) &&
        isFlowStepReady(d, "trainingLocation") &&
        (!catalog || hasEligiblePriorityDrill(d, catalog))
      );
    case "beforeStart":
    case "makingPlan":
    case "plan":
      return (
        profileFromDraft(d) !== null && (!catalog || hasEligiblePriorityDrill(d, catalog))
      );
    default: {
      // Diet is an optional private note: Continue can leave it unanswered.
      if (step === "diet") return true;
      const options = answerOptions[step as keyof typeof answerOptions];
      if (!options) return true;
      const value = d.answers?.[step as keyof OnboardingAnswers];
      return typeof value === "string" && (options as readonly string[]).includes(value);
    }
  }
}
export function finishOnboardingDraft(
  data: AppData,
  draft: FlowDraft,
  catalog: Drill[],
  replay = false,
  now = new Date(),
): AppData | null {
  const hasTrainingNeeds = ["helpAreas", "priority", "obstacles"].some(
    (key) => draft.answers && key in draft.answers,
  );
  if (
    hasTrainingNeeds &&
    (!(["focus", "priority", "obstacles"] as const).every((step) =>
      isFlowStepReady(draft, step),
    ) ||
      !hasEligiblePriorityDrill(draft, catalog))
  )
    return null;
  const goal = supportedGoalForPriority(draft.answers?.priority);
  const profile = profileFromDraft(goal ? { ...draft, goal } : draft);
  if (!profile) return null;
  const startingOverall = onboardingStartingOverall(
    data,
    draft.answers?.playingLevel ?? draft.answers?.years,
  );
  const startingStats = onboardingStartingStats(
    data,
    startingOverall,
    profile.position,
    draft.answers,
  );
  const completed = {
    ...completeOnboarding(
      data,
      {
        ...profile,
        ...(startingOverall === undefined ? {} : { startingOverall }),
        ...(startingStats ? { startingStats } : {}),
      },
      matchPlan(catalog, profile),
      replay,
    ),
    onboardingAnswers: sanitizeOnboardingAnswers(
      replay ? { ...data.onboardingAnswers, ...draft.answers } : draft.answers,
    ),
  };
  return !replay && canAutoEnrollPositionProgram(data, profile)
    ? enrollPositionProgram(completed, now)
    : completed;
}
