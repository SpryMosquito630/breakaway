import { readHostedAnalysisConfig } from "./hostedAnalysis";

/** Public HTTPS endpoint only; player sign-in supplies the per-request credential. */
export const ACCOUNT_AI_REQUESTED = process.env.EXPO_PUBLIC_ACCOUNT_AI_ENABLED === "true";
export const ACCOUNT_AI_CONFIG = ACCOUNT_AI_REQUESTED
  ? readHostedAnalysisConfig(
      process.env.EXPO_PUBLIC_ACCOUNT_AI_ENABLED,
      process.env.EXPO_PUBLIC_ACCOUNT_AI_URL,
    )
  : null;
