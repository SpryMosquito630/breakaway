import { drills } from "../data/drills";
import { keeperDrills } from "../domain/training";
import { trainingPrograms } from "../domain/trainingProgram";
import ledger from "./asset-ledger.json";

/** Describes shipped native content, never browser-cache or remote availability. */
export const offlineDrills = [...drills, ...keeperDrills].map((drill) => ({
  id: drill.id,
  name: drill.name,
  instructions: drill.steps.length > 0,
  photo: ledger.assets.some(
    (asset) => asset.kind === "photo" && asset.drillIds.includes(drill.id),
  ),
  video: ledger.assets.some(
    (asset) => asset.kind === "video" && asset.drillIds.includes(drill.id),
  ),
}));
export const offlinePrograms = trainingPrograms.map((program) => {
  const ids = [...new Set(program.weeks.flatMap((week) => [...week.ids]))];
  const content = ids.map((id) => offlineDrills.find((drill) => drill.id === id));
  return {
    id: program.id,
    name: program.name,
    ids,
    instructions: content.filter((drill) => drill?.instructions).length,
    photos: content.filter((drill) => drill?.photo).length,
    videos: content.filter((drill) => drill?.video).length,
    missingVideoIds: ids.filter(
      (id) => !offlineDrills.find((drill) => drill.id === id)?.video,
    ),
    bytes: ledger.assets
      .filter((asset) => asset.drillIds.some((id) => ids.includes(id)))
      .reduce((total, asset) => total + asset.bytes, 0),
  };
});
export const offlineSummary = {
  drills: offlineDrills.length,
  instructions: offlineDrills.filter((drill) => drill.instructions).length,
  photos: offlineDrills.filter((drill) => drill.photo).length,
  videos: offlineDrills.filter((drill) => drill.video).length,
  missingVideos: offlineDrills.filter((drill) => !drill.video),
  videoBytes: ledger.assets
    .filter((asset) => asset.kind === "video")
    .reduce((total, asset) => total + asset.bytes, 0),
  photoBytes: ledger.assets
    .filter((asset) => asset.kind === "photo")
    .reduce((total, asset) => total + asset.bytes, 0),
  posterBytes: ledger.assets
    .filter((asset) => asset.kind === "poster")
    .reduce((total, asset) => total + asset.bytes, 0),
  bytes: ledger.assets.reduce((total, asset) => total + asset.bytes, 0),
};
