import { trainingResultStatus, type History } from "../domain/model";
import { practiceResultSummary } from "../domain/practiceActions";
import { plural, type Locale } from "./catalog";
import { template } from "./templates";
export function presentPracticeSummary(history: History, locale: Locale) {
  const original = practiceResultSummary(history);
  if (locale !== "es" || !original) return original;
  if (!history.drills?.length)
    return template("practice.legacySkipped", { count: history.skipped }, locale);
  const skipped = history.drills.filter(
    (result) => trainingResultStatus(result) === "skipped",
  ).length;
  const form = (n: number) =>
    plural(n, { one: "one", other: "other" }, locale) as "one" | "other";
  return (
    [
      skipped
        ? template(`practice.skipped.${form(skipped)}`, { count: skipped }, locale)
        : "",
    ]
      .filter(Boolean)
      .join(" · ") + "."
  );
}
