export type UsageCounter = {
  limit: number;
  used: number;
  remaining: number;
  unlimited?: false;
};
export type UnlimitedAnalysisCounter = {
  limit: null;
  used: number;
  remaining: null;
  unlimited: true;
};
export type AIUsage = {
  scope: "preview_service" | "verified_account" | "firebase_uid";
  resetAt: string;
  coach?: UsageCounter;
  analysis?: UsageCounter | UnlimitedAnalysisCounter;
  sharedSafety?: UsageCounter;
};
function counter(value: unknown): UsageCounter | null {
  if (!value || typeof value !== "object") return null;
  const row = value as UsageCounter;
  return Number.isInteger(row.limit) &&
    (row.unlimited === undefined || row.unlimited === false) &&
    row.limit >= 0 &&
    row.limit <= 100000 &&
    Number.isInteger(row.used) &&
    row.used >= 0 &&
    row.used <= 1000000 &&
    Number.isInteger(row.remaining) &&
    row.remaining === Math.max(0, row.limit - row.used)
    ? { limit: row.limit, used: row.used, remaining: row.remaining }
    : null;
}
/** Authenticated metadata only. Never derive remaining counts from health or local guesses. */
export function readAIUsage(value: unknown, now = Date.now()): AIUsage | null {
  if (!value || typeof value !== "object") return null;
  const raw = "usage" in value ? value.usage : value;
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<AIUsage>;
  if (
    !["preview_service", "verified_account", "firebase_uid"].includes(row.scope ?? "") ||
    typeof row.resetAt !== "string"
  )
    return null;
  const reset = Date.parse(row.resetAt);
  if (!Number.isFinite(reset) || reset <= now || reset > now + 48 * 60 * 60 * 1000)
    return null;
  const result: AIUsage = { scope: row.scope!, resetAt: new Date(reset).toISOString() };
  for (const key of ["coach", "sharedSafety"] as const) {
    if (row[key] !== undefined) {
      const parsed = counter(row[key]);
      if (!parsed) return null;
      result[key] = parsed;
    }
  }
  if (row.analysis !== undefined) {
    const analysis = row.analysis;
    if (
      row.scope === "verified_account" &&
      analysis !== null &&
      typeof analysis === "object" &&
      analysis.unlimited === true &&
      analysis.limit === null &&
      analysis.remaining === null &&
      Number.isInteger(analysis.used) &&
      analysis.used >= 0 &&
      analysis.used <= 1000000
    )
      result.analysis = {
        limit: null,
        used: analysis.used,
        remaining: null,
        unlimited: true,
      };
    else {
      const parsed = counter(analysis);
      if (!parsed) return null;
      result.analysis = parsed;
    }
  }
  return result.coach || result.analysis ? result : null;
}
export function validPaidRequestId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)
  );
}
