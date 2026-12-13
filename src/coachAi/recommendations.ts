import type { Locale } from "../i18n/catalog";
import { analysisCoachText, analysisCoachFormat } from "../i18n/analysisCoachCopy";
import { goalLabel } from "../i18n/domainLabels";
import { presentDrill } from "../i18n/presentDrill";
import { canonicalOfflineQuestion } from "./authoredQuestions";
import {
  allowed,
  matchPlan,
  recommendedForPosition,
  type AppData,
  type Drill,
  type Goal,
} from "../domain/model";
import { savedCoachContext } from "./savedContext";
import { localGuide } from "./guide";
import {
  COACH_CONTEXT_CHARACTERS,
  pythonContextCharacters,
  type CoachTrainingContext,
} from "./contextBudget";

export type CoachReply = {
  reply: string;
  drillIds: string[];
  source: "offline" | "openai" | "gemini" | "apple";
};
/** Coach availability is independent of the saved age range. Other features keep their own gates. */
export function remoteCoachAllowed(
  _age: AppData["profile"]["ageBand"],
  enabled: boolean,
) {
  return enabled;
}
function injuryConcern(message: string): boolean {
  const query = message.normalize("NFD").replace(/\p{M}/gu, "");
  return (
    /\b(injur\w*|pain\w*|hurt(?:s|ing)?|sore(?:ness)?|dizz\w*|knees?|ankles?|sprain\w*|strain(?:ed|ing|s)?|swollen|swelling|concuss\w*|faint(?:ed|ing)?|bleed\w*|bruis\w*|headaches?|numb(?:ness)?|cramps?|limp(?:ing)?|ach(?:e|es|ing))\b|\blight[- ]?headed(?:ness)?\b/i.test(
      query,
    ) ||
    /\b(dolor|duele\w*|lesion\w*|mareo\w*|sangr\w*|hinch\w*|rodillas?|tobillos?)\b/i.test(
      query,
    )
  );
}
function requestedGoal(message: string): Goal | undefined {
  const query = message.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (/\b(finish\w*|shoot\w*|remat\w*|finaliza\w*)\b/.test(query)) return "Finishing";
  if (/\b(defend\w*|defens\w*|jockey)\b/.test(query)) return "Defending";
  if (/\b(quick\w*|footwork|agility|rapidez|agilidad)\b/.test(query)) return "Quickness";
  if (/\b(stamina|endurance|fitness|conditioning|resistencia)\b/.test(query))
    return "Stamina";
  return /\b(weak\w*|other foot|non[- ]dominant|pie menos habil|pie debil)\b/.test(query)
    ? "Weaker foot"
    : /\b(pass\w*|first touch|pases?|pasar)\b/.test(query)
      ? "Passing"
      : /\b(dribbl\w*|turn\w*|regat\w*)\b/.test(query)
        ? "Dribbling"
        : /\b(control\w*|touch\w*)\b/.test(query)
          ? "Ball control"
          : undefined;
}
export function coachDrills(message: string, data: AppData, catalog: Drill[]) {
  message = canonicalOfflineQuestion(message, catalog);
  if (injuryConcern(message)) return [];
  const focus = requestedGoal(message);
  const goal = focus ?? data.profile.goal;
  const profile = { ...data.profile, goal };
  return matchPlan(focus ? catalog.filter((d) => d.skill === focus) : catalog, profile)
    .map((id) => catalog.find((d) => d.id === id)!)
    .filter(Boolean);
}
export function offlineCoach(
  message: string,
  data: AppData,
  catalog: Drill[],
  locale: Locale = "en",
): CoachReply {
  message = canonicalOfflineQuestion(message, catalog);
  if (injuryConcern(message))
    return {
      source: "offline",
      reply: analysisCoachText("Stop and tell a parent or coach.", locale),
      drillIds: [],
    };
  if (/\b(diet|calori\w*|weight|nutrition|supplement\w*)\b/i.test(message))
    return {
      source: "offline",
      reply: analysisCoachText(
        "This offline guide only matches football drills. For health, injury or food questions, ask a qualified professional or a trusted adult.",
        locale,
      ),
      drillIds: [],
    };
  if (
    /\b(test\w*|score\w*|assess\w*|progress|history|session\w*|complete\w*|week)\b/i.test(
      message,
    ) &&
    !/practice|drill|today/i.test(message)
  )
    return {
      source: "offline",
      reply: localGuide(message, data, catalog, locale),
      drillIds: [],
    };
  if (/\bplan\b/i.test(message) && !requestedGoal(message))
    return {
      source: "offline",
      reply: localGuide(message, data, catalog, locale),
      drillIds: [],
    };
  const focus = requestedGoal(message);
  if (
    !focus &&
    (!/\b(practi\w*|train\w*|drill\w*|start|focus)\b/i.test(message) ||
      /\b(shoot\w*|finish\w*|defend\w*|tackl\w*|heading|goalkeep\w*|fitness|sprint\w*)\b/i.test(
        message,
      ))
  )
    return {
      source: "offline",
      reply: analysisCoachText(
        "This offline guide matches catalog drills, rather than answering general questions. Try Passing, Weaker foot, Dribbling or Ball control. You can also ask about your saved plan or sessions.",
        locale,
      ),
      drillIds: [],
    };
  const matches = coachDrills(message, data, catalog);
  if (!matches.length)
    return {
      source: "offline",
      reply: focus
        ? analysisCoachFormat(
            "No {0} catalog drills match your setup. Update your equipment or space in Training preferences, or browse Drills.",
            locale,
            goalLabel(focus, locale).toLowerCase(),
          )
        : analysisCoachText(
            "No catalog drills match your setup. Update your equipment or space in Training preferences, or browse Drills.",
            locale,
          ),
      drillIds: [],
    };
  return {
    source: "offline",
    reply: analysisCoachFormat(
      "{0}\n\nTry {1}. {2}",
      locale,
      focus
        ? analysisCoachFormat(
            "Let’s work on {0}.",
            locale,
            goalLabel(focus, locale).toLowerCase(),
          )
        : analysisCoachText("Here’s a good place to start.", locale),
      presentDrill(matches[0], locale).name,
      presentDrill(matches[0], locale).cue,
    ),
    drillIds: matches.map((d) => d.id),
  };
}
/** Only explicitly disclosed training preferences and eligible catalog facts; no private profile or clips. */
export function coachContext(data: AppData, catalog: Drill[]) {
  return coachContextWithCoverage(data, catalog).context;
}

/** Retain complete factual records only; matching IDs never advertise omitted details. */
export function coachContextWithCoverage(
  data: AppData,
  catalog: Drill[],
  includeSaved = false,
  catalogScope?: "authored-only",
) {
  const eligible = catalog.filter(
    (d) => allowed(d, data.profile) && recommendedForPosition(d, data.profile),
  );
  let context: CoachTrainingContext = {
    position: data.profile.position ?? "Still exploring",
    goal: data.profile.goal,
    plan: [],
    allowedDrillIds: [],
    ...(catalogScope ? { catalogScope } : {}),
    ...(includeSaved ? savedCoachContext(data, catalog) : {}),
  };
  const currentIds = new Set(context.currentPlan?.map((row) => row.id) ?? []);
  const ordered = [...eligible].sort(
    (a, b) => Number(currentIds.has(b.id)) - Number(currentIds.has(a.id)),
  );
  for (const drill of ordered) {
    if (context.plan.length >= 100) break;
    const candidate = {
      ...context,
      plan: [...context.plan, { id: drill.id, name: drill.name, cue: drill.cue }],
      allowedDrillIds: [...context.allowedDrillIds, drill.id],
    };
    if (pythonContextCharacters(candidate) <= COACH_CONTEXT_CHARACTERS)
      context = candidate;
  }
  return {
    context,
    eligibleDrillCount: eligible.length,
    sharedDrillCount: context.plan.length,
  };
}

export function validateCoachReply(
  value: unknown,
  allowedIds: string[],
  expectedSource: "openai" | "gemini" = "openai",
): CoachReply {
  const v = value as Partial<CoachReply> | null;
  if (
    !v ||
    v.source !== expectedSource ||
    typeof v.reply !== "string" ||
    !v.reply.trim() ||
    v.reply.length > 3000 ||
    !Array.isArray(v.drillIds) ||
    v.drillIds.length > 4 ||
    v.drillIds.some((id) => typeof id !== "string" || !allowedIds.includes(id))
  )
    throw Error("AI returned an invalid reply. Try again or use the offline guide.");
  return {
    reply: v.reply.trim(),
    drillIds: [...new Set(v.drillIds)],
    source: expectedSource,
  };
}
