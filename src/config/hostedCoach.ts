import { readHostedAnalysisConfig } from "./hostedAnalysis";

/** Coach has its own hosted opt-in; media attestation settings stay independent. */
export function readHostedCoachConfig(
  enabled?: string,
  endpoint?: string,
  apiKey?: string,
  projectId?: string,
) {
  const host = readHostedAnalysisConfig(enabled, endpoint);
  if (
    !host ||
    !apiKey ||
    !/^AIza[A-Za-z0-9_-]{30,100}$/.test(apiKey) ||
    !projectId ||
    !/^[a-z][a-z0-9-]{4,62}$/.test(projectId)
  )
    return null;
  return { ...host, apiKey, projectId };
}
export const HOSTED_COACH_REQUESTED =
  process.env.EXPO_PUBLIC_HOSTED_COACH_ENABLED === "true";
export const HOSTED_COACH_CONFIG = readHostedCoachConfig(
  process.env.EXPO_PUBLIC_HOSTED_COACH_ENABLED,
  process.env.EXPO_PUBLIC_HOSTED_COACH_URL,
  process.env.EXPO_PUBLIC_COACH_FIREBASE_API_KEY,
  process.env.EXPO_PUBLIC_COACH_FIREBASE_PROJECT_ID,
);
