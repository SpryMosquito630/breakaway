import { assignmentIssues, type SessionAssignment } from "../exchange/domain";
import type { AppData, Drill } from "../domain/model";
import type { Locale } from "./catalog";
import { drillName } from "./drillNames";
import { gearLabel, spaceLabel } from "./domainLabels";
export function presentAssignmentIssues(
  data: AppData,
  assignment: SessionAssignment,
  catalog: Drill[],
  locale: Locale,
  now = new Date(),
) {
  const issues = assignmentIssues(data, assignment, catalog, now);
  if (locale !== "es") return issues;
  return issues.map((issue) => {
    if (issue === "A drill is not available in this version of the app.")
      return "Un ejercicio no está disponible en esta versión de la aplicación.";
    const drill = catalog.find(
      (d) =>
        issue ===
        `${d.name} needs ${d.gear.join(" + ") || "a ball"} and ${d.space.toLowerCase()}.`,
    );
    return drill
      ? `${drillName(drill, locale)} necesita ${drill.gear.map((g) => gearLabel(g, locale)).join(" + ") || "un balón"} y ${spaceLabel(drill.space, locale).toLowerCase()}.`
      : issue;
  });
}
