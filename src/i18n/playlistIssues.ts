import { playlistIssues } from "../domain/training";
import type { Drill, Profile } from "../domain/model";
import type { Locale } from "./catalog";
import { drillName } from "./drillNames";
import { gearLabel, spaceLabel } from "./domainLabels";
/** Validation remains authoritative; only its exact authored messages are presented. */
export function presentPlaylistIssues(
  ids: string[],
  catalog: Drill[],
  profile: Profile,
  locale: Locale,
) {
  const issues = playlistIssues(ids, catalog, profile);
  if (locale !== "es") return issues;
  const fixed: Record<string, string> = {
    "Choose at least one drill.": "Elige al menos un ejercicio.",
    "A playlist can contain up to 8 drills.": "Una lista admite hasta 8 ejercicios.",
    "A drill is no longer available.": "Un ejercicio ya no está disponible.",
  };
  return issues.map((issue) => {
    if (fixed[issue]) return fixed[issue];
    const drill = catalog.find(
      (d) =>
        issue ===
        `${d.name}: requires ${d.space.toLowerCase()}${d.gear.length ? " and " + d.gear.join(", ") : ""}.`,
    );
    return drill
      ? `${drillName(drill, locale)}: necesita ${spaceLabel(drill.space, locale).toLowerCase()}${drill.gear.length ? " y " + drill.gear.map((g) => gearLabel(g, locale)).join(", ") : ""}.`
      : issue;
  });
}
