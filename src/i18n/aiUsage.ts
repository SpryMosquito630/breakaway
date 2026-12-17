import { readAIUsage, type AIUsage } from "../coachAi/usage";
import type { Locale } from "./catalog";
export function aiUsagePresentation(
  usage: AIUsage | null,
  feature: "coach" | "analysis",
  locale: Locale,
  now = Date.now(),
) {
  const current = readAIUsage(usage, now);
  const count = current?.[feature];
  if (!current || !count) return null;
  const number = count.unlimited
    ? null
    : Math.min(count.remaining, current.sharedSafety?.remaining ?? count.remaining);
  const label = count.unlimited
    ? (locale === "es" ? "Análisis ilimitados" : "Unlimited analyses") +
      (current.sharedSafety
        ? locale === "es"
          ? ` · ${current.sharedSafety.remaining} solicitudes compartidas restantes hoy`
          : ` · ${current.sharedSafety.remaining} shared requests left today`
        : "")
    : locale === "es"
      ? feature === "coach"
        ? `${number} mensajes restantes`
        : `${number} análisis restantes`
      : feature === "coach"
        ? `${number} messages left`
        : `${number} analyses left`;
  const scope =
    current.scope === "preview_service"
      ? locale === "es"
        ? "Vista previa compartida"
        : "Shared preview"
      : current.scope === "firebase_uid"
        ? locale === "es"
          ? "Esta conexión"
          : "This connection"
        : locale === "es"
          ? "Tu cuenta"
          : "Your account";
  const reset = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(new Date(current.resetAt));
  return {
    text: `${scope} · ${label}`,
    accessibilityLabel: `${scope}. ${label}. ${locale === "es" ? "Se restablece" : "Resets"} ${reset} UTC.`,
  };
}
