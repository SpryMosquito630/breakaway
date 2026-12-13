import { drills } from "../data/drills";
import type { AppData, Drill } from "../domain/model";
import { keeperDrills, trainingPlanToday } from "../domain/training";
import { coachContextWithCoverage } from "./recommendations";

const authored = new Map([...drills, ...keeperDrills].map((drill) => [drill.id, drill]));

/** Remote context never promotes a user's freeform drill text to public catalog facts. */
export function remoteCoachContextWithCoverage(
  data: AppData,
  catalog: Drill[],
  includeSaved: boolean,
) {
  const customIds = new Set(data.customDrills?.map((drill) => drill.id) ?? []);
  const safe = catalog.flatMap((drill) => {
    const canonical = authored.get(drill.id);
    if (
      !canonical ||
      customIds.has(drill.id) ||
      drill.name !== canonical.name ||
      (drill.version ?? 1) !== (canonical.version ?? 1) ||
      (drill.cue !== canonical.cue &&
        !canonical.variants?.some((variant) => variant.cue === drill.cue))
    )
      return [];
    return [canonical];
  });
  const sharing = coachContextWithCoverage(data, safe, includeSaved, "authored-only");
  const safeIds = new Set(sharing.context.allowedDrillIds);
  // An incomplete projection must not masquerade as the player's complete actual plan.
  if (includeSaved && trainingPlanToday(data, catalog).some((id) => !safeIds.has(id)))
    delete sharing.context.currentPlan;
  return sharing;
}
