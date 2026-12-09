import type { Locale } from "./catalog";
export const localeStorageKey = "breakaway-language-v1";
export type LocalePreference = { version: 1; locale: Locale };
export function initialLocale(): LocalePreference {
  return { version: 1, locale: "en" };
}
/** A separate preference: never reads or rewrites the player's training data. */
export function restoreLocale(value: unknown): LocalePreference {
  if (!value || typeof value !== "object") return initialLocale();
  const saved = value as Partial<LocalePreference>;
  return saved.version === 1 && (saved.locale === "en" || saved.locale === "es")
    ? { version: 1, locale: saved.locale }
    : initialLocale();
}
