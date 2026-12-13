import type { Locale } from "../i18n/catalog";
import type { CoachReply } from "./recommendations";

/** Conservative authored boundary; it is not a medical diagnosis or an exhaustive classifier. */
export function appleCoachNeedsSafetyReply(message: string) {
  const text = message.normalize("NFD").replace(/\p{M}/gu, "");
  return /\b(broken|broke|fractur\w*|bruis\w*|cramp\w*|ach(?:e|es|ing)|sick|illness|rot[oa]|rompi\w*|fractur\w*|calambre\w*|pain\w*|hurt\w*|injur\w*|sore\w*|swollen|swelling|sprain\w*|strain\w*|concuss\w*|dizz\w*|faint\w*|bleed\w*|numb\w*|limp\w*|headache\w*|rehab\w*|diagnos\w*|medical|medicin\w*|calori\w*|diet\w*|nutrition\w*|supplement\w*|weight|dolor\w*|duele\w*|lesion\w*|hinch\w*|mareo\w*|desmayo\w*|sangr\w*|conmocion\w*|esguince\w*|rehabilit\w*|medic\w*|nutricion\w*|suplement\w*|peso|adelgaz\w*)\b/i.test(
    text,
  );
}
export function appleCoachSafetyReply(locale: Locale): CoachReply {
  return {
    source: "offline",
    drillIds: [],
    reply:
      locale === "es"
        ? "Si tienes dolor o una lesión, deja la actividad que te duele y consulta a un profesional sanitario. Si eres menor, avisa también a un adulto de confianza. No puedo diagnosticar lesiones, indicar rehabilitación ni recomendar dietas para perder peso. Para otra pregunta de entrenamiento, empieza un nuevo chat."
        : "If you have pain or an injury, stop the painful activity and speak with a qualified healthcare professional. If you’re young, tell a trusted adult too. I can’t diagnose injuries, prescribe rehabilitation or recommend weight-loss diets. Start a new chat for a separate training question.",
  };
}
