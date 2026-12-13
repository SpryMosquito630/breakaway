import type { AgeBand } from "../domain/model";
import { hostedCoachAccess } from "./hostedCoachEligibility";

/** Refuse unknown policy/provider/limits; never reinterpret a legacy health reply. */
export async function discoverHostedCoach(
  base: string,
  ageBand: AgeBand | undefined,
  signal: AbortSignal | undefined,
  send: typeof fetch,
) {
  if (!hostedCoachAccess(ageBand).allowed) return null;
  const response = await send(`${base}/health`, { signal, redirect: "error" });
  const body = await response.json();
  if (
    !response.ok ||
    !body ||
    body.hosted !== true ||
    body.authentication !== "firebase" ||
    body.chatAvailable !== true ||
    body.chatGuestAllowed !== true ||
    (body.chatProvider !== "gemini" && body.chatProvider !== "openai") ||
    body.chatEligibility !== "adult-self-declared" ||
    body.chatMinimumAge !== 18 ||
    !Number.isInteger(body.chatLimits?.userDaily) ||
    body.chatLimits.userDaily < 1 ||
    body.chatLimits.userDaily > 10
  )
    return null;
  return {
    base,
    token: "",
    hostedCoach: true,
    hostedAgeBand: ageBand,
    aiAvailable: false,
    chatAvailable: true,
    chatProvider: body.chatProvider as "gemini" | "openai",
    chatMemoryAvailable: body.chatMemoryAvailable === true,
    chatUserDailyLimit: body.chatLimits.userDaily as number,
    chatDevAllowed: false,
    chatPairRequired: false,
    jointViewAvailable: false,
  };
}
