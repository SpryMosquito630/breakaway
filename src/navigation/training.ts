export type TrainingPane = "Plan" | "Drills";

/** Keep the existing Today route so saved links still reach the training home. */
export function trainingDestination(pane: TrainingPane) {
  return { screen: "Today", params: { pane } };
}

export function requestedTrainingPane(value: unknown): TrainingPane | undefined {
  return value === "Plan" || value === "Drills" ? value : undefined;
}
