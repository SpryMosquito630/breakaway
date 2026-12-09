import type { Goal } from "./model";

/** Stable local reflection IDs; these describe requests, never measured ability. */
export const helpAreaIds = [
  "ball-close",
  "first-touch",
  "passing",
  "beating-defender",
  "finishing",
  "weaker-foot",
  "defending",
  "quickness",
  "stamina",
  "not-sure",
] as const;
export type HelpArea = (typeof helpAreaIds)[number];
export const notSure = "not-sure";

export const helpAreaLabels: Record<HelpArea, string> = {
  "ball-close": "Keeping the ball close",
  "first-touch": "My first touch",
  passing: "Passing",
  "beating-defender": "Beating a defender",
  finishing: "Finishing",
  "weaker-foot": "Using my weaker foot",
  defending: "Defending",
  quickness: "Getting quicker",
  stamina: "Lasting longer in games",
  "not-sure": "I’m not sure yet",
};

const obstacleIds = {
  "ball-close": ["ball-runs-away", "look-down", "lose-under-pressure"],
  "first-touch": ["touch-too-far", "ball-under-feet", "touch-wrong-direction"],
  passing: ["pass-off-target", "pass-wrong-weight", "pass-rushed"],
  "beating-defender": ["move-predictable", "lose-during-move", "cannot-get-past"],
  finishing: ["shot-off-target", "shot-weak", "shot-rushed"],
  "weaker-foot": ["avoid-weaker-foot", "weak-touch", "weak-pass"],
  defending: ["beaten-one-on-one", "commit-too-early", "lose-player"],
  quickness: ["slow-first-steps", "slow-change-direction", "slow-with-ball"],
  stamina: ["tire-early", "cannot-repeat-runs", "technique-fades"],
  "not-sure": ["lose-ball", "rushed-on-ball", "unsure-what-to-practice"],
} as const;

export const obstacleLabels: Record<string, string> = {
  "ball-runs-away": "The ball gets too far away from me",
  "look-down": "I have to keep looking down at the ball",
  "lose-under-pressure": "I lose the ball when someone gets close",
  "touch-too-far": "My first touch sends the ball too far away",
  "ball-under-feet": "The ball gets stuck under my feet",
  "touch-wrong-direction": "My touch takes me the wrong way",
  "pass-off-target": "My passes miss the player or target",
  "pass-wrong-weight": "My passes are too soft or too hard",
  "pass-rushed": "I rush my pass when someone presses me",
  "move-predictable": "The defender can read my move",
  "lose-during-move": "I lose control while trying a move",
  "cannot-get-past": "I make a move but cannot get past them",
  "shot-off-target": "My shots miss the target",
  "shot-weak": "I struggle to strike the ball cleanly",
  "shot-rushed": "I rush when a chance comes",
  "avoid-weaker-foot": "I avoid using my weaker foot",
  "weak-touch": "My touch feels awkward on that side",
  "weak-pass": "My weaker-foot passes miss the target",
  "beaten-one-on-one": "Players get past me one-on-one",
  "commit-too-early": "I go for the ball too early",
  "lose-player": "I lose track of the player I’m marking",
  "slow-first-steps": "My first few steps feel slow",
  "slow-change-direction": "I struggle to change direction quickly",
  "slow-with-ball": "I slow down a lot with the ball",
  "tire-early": "I get tired before the game is over",
  "cannot-repeat-runs": "I struggle to repeat runs",
  "technique-fades": "My touch and passing slip when I’m tired",
  "lose-ball": "I often lose the ball",
  "rushed-on-ball": "I feel rushed when I get the ball",
  "unsure-what-to-practice": "I don’t know what to practice first",
  "not-sure": "I’m not sure yet",
};

export function isHelpArea(value: unknown): value is HelpArea {
  return typeof value === "string" && helpAreaIds.includes(value as HelpArea);
}

export function obstaclesForPriority(priority?: HelpArea): readonly string[] {
  return priority ? [...obstacleIds[priority], notSure] : [];
}

/** Choosing unsure clears specifics; choosing a specific clears unsure. */
export function toggleExclusiveChoice(
  selected: readonly string[],
  choice: string,
): string[] {
  if (selected.includes(choice)) return selected.filter((item) => item !== choice);
  return choice === notSure
    ? [notSure]
    : [...selected.filter((item) => item !== notSure), choice];
}

function sanitizeChoices(raw: unknown, allowed: readonly string[]): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result = allowed.filter((id) => raw.includes(id));
  return result.includes(notSure) ? [notSure] : result;
}

export type TrainingNeedAnswers = {
  helpAreas?: HelpArea[];
  priority?: HelpArea;
  obstacles?: string[];
};

export function sanitizeTrainingNeeds(raw: Record<string, unknown>): TrainingNeedAnswers {
  const helpAreas = sanitizeChoices(raw.helpAreas, helpAreaIds) as HelpArea[] | undefined;
  const priority =
    isHelpArea(raw.priority) && helpAreas?.includes(raw.priority)
      ? raw.priority
      : undefined;
  const obstacles = priority
    ? sanitizeChoices(raw.obstacles, obstaclesForPriority(priority))
    : undefined;
  return {
    ...(helpAreas ? { helpAreas } : {}),
    ...(priority ? { priority } : {}),
    ...(obstacles ? { obstacles } : {}),
  };
}

/** Only curricula already implemented by the drill catalog are mapped here. */
export function supportedGoalForPriority(priority?: HelpArea): Goal | null {
  switch (priority) {
    case "ball-close":
    case "first-touch":
      return "Ball control";
    case "beating-defender":
      return "Dribbling";
    case "passing":
      return "Passing";
    case "weaker-foot":
      return "Weaker foot";
    case "finishing":
      return "Finishing";
    case "defending":
      return "Defending";
    case "quickness":
      return "Quickness";
    case "stamina":
      return "Stamina";
    case "not-sure":
      return "Ball control";
    default:
      return null;
  }
}
