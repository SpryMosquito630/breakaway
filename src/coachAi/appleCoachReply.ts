import type { AppData, Drill } from "../domain/model";
import type { Locale } from "../i18n/catalog";
import type { ChatTurn } from "./conversation";
import type { CoachReply } from "./recommendations";
import { AppleCoachError, type AppleCoachRunner } from "./appleCoach";
import { appleCoachContext, appleCoachDrillReferences } from "./appleCoachContext";
import { appleCoachNeedsSafetyReply, appleCoachSafetyReply } from "./appleCoachSafety";

/** Every local failure stays local. The caller explicitly offers the authored guide. */
export async function requestAppleCoach(options: {
  runner: AppleCoachRunner;
  data: AppData;
  catalog: Drill[];
  turns: ChatTurn[];
  id: number;
  question: string;
  locale: Locale;
}): Promise<CoachReply> {
  const { runner, data, catalog, turns, id, question, locale } = options;
  // An ambiguous follow-up must not turn an injury conversation into a drill prescription.
  const currentIndex = turns.findIndex((turn) => turn.id === id);
  const previous = currentIndex < 0 ? turns : turns.slice(0, currentIndex);
  if (
    appleCoachNeedsSafetyReply(question) ||
    previous.some((turn) => appleCoachNeedsSafetyReply(turn.question))
  )
    return appleCoachSafetyReply(locale);
  const context = appleCoachContext(data, catalog, turns, id, locale);
  try {
    const reply = await runner.run({
      instructions: context.instructions,
      prompt: question,
    });
    return {
      source: "apple",
      reply,
      drillIds: context.allowDrillActions
        ? appleCoachDrillReferences(reply, context.drillIds, catalog, locale)
        : [],
    };
  } catch (error) {
    if (error instanceof AppleCoachError && error.code === "safety")
      return appleCoachSafetyReply(locale);
    throw error;
  }
}
