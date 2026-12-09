import { getInAppDrillDemo } from "./drill-demos";
import { getProfessionalDrillReference } from "./drill-professional-references";
import { canEmbedYoutubeDemo } from "../domain/drillVideo";
import type { Profile } from "../domain/model";

/** Local metadata only: never contacts the provider while browsing. */
export function hasAvailableDrillVideo(
  id: string,
  ageBand: Profile["ageBand"],
  now = Date.now(),
) {
  if (getInAppDrillDemo(id)) return true;
  const reference = getProfessionalDrillReference(id);
  return reference ? canEmbedYoutubeDemo(reference, ageBand, now) : false;
}
