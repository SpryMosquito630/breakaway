import { drills } from "../data/drills";
import { keeperDrills } from "../domain/training";
import { trainingPrograms } from "../domain/trainingProgram";
import { drillPhotos } from "../data/drill-media";
import { getInAppDrillDemo, drillDemos } from "../data/drill-demos";
import { drillInstructions } from "../data/drill-instruction";
import ledger from "./asset-ledger.json";
import type { PackageContent } from "./packageTypes";
export function packageContent(programId: string): PackageContent {
  const program = trainingPrograms.find((item) => item.id === programId);
  if (!program) throw Error("Choose an existing training program.");
  const ids = [...new Set(program.weeks.flatMap((week) => [...week.ids]))];
  const assets = ledger.assets.filter((asset) =>
    asset.drillIds.some((id) => ids.includes(id)),
  );
  return {
    program,
    assets,
    drills: ids.map((id) => {
      const drill = [...drills, ...keeperDrills].find((item) => item.id === id);
      const originalDemo = drillDemos[id];
      const photo =
        drillPhotos[id] ??
        (originalDemo
          ? {
              credit: originalDemo.credit,
              page: originalDemo.page,
              license: originalDemo.license.url,
              description: originalDemo.description,
            }
          : undefined);
      const photoFile = assets.find(
        (asset) => asset.kind === "photo" && asset.drillIds.includes(id),
      );
      if (!drill || !photo || !photoFile)
        throw Error(
          `The guide or photo for ${id} is unavailable. Try again after updating the app.`,
        );
      const demo = getInAppDrillDemo(id);
      const video = assets.find(
        (asset) => asset.kind === "video" && asset.drillIds.includes(id),
      );
      if (video && (!demo || demo.kind !== "local"))
        throw Error(`Video rights metadata for ${id} is unavailable.`);
      return {
        ...drill,
        ...drillInstructions[id],
        photo: {
          file: photoFile.file,
          attribution: {
            credit: photo.credit,
            page: photo.page,
            license: photo.license,
            description: photo.description,
          },
        },
        ...(video && demo
          ? {
              video: {
                file: video.file,
                poster: assets.find(
                  (asset) => asset.kind === "poster" && asset.drillIds.includes(id),
                )?.file,
                attribution: {
                  credit: demo.credit,
                  page: demo.page,
                  license: demo.license.url,
                  changes: demo.license.changes,
                  description: demo.description,
                  limit: demo.limit,
                },
              },
            }
          : {}),
      };
    }),
  };
}
