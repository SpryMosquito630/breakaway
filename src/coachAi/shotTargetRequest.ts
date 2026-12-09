import {
  validTargetMetadata,
  validBodyRegionFeedback,
  validTargetSelection,
  type ShotTargetSelection,
} from "../domain/shotTarget";
import { ServiceError } from "./serviceResponse";

export function checkedTargetResponse<T>(
  value: T,
  target: ShotTargetSelection | undefined,
  selectionHash: string | undefined,
  path: string,
): T {
  if (
    target &&
    (!selectionHash ||
      !validTargetMetadata(value, 30, target, selectionHash) ||
      (path === "shot-review" && !validBodyRegionFeedback(value, 30)))
  )
    throw new ServiceError(
      "This result belongs to another player selection. Reselect the player and retry.",
      "invalid_target_result",
    );
  return value;
}
/** Read and verify the exact file object subsequently appended to the upload. */
export async function assertTargetUploadSource<
  T extends { arrayBuffer: () => Promise<ArrayBuffer> },
>(file: T, target: ShotTargetSelection, digest: (bytes: ArrayBuffer) => Promise<string>) {
  if (
    !validTargetSelection(target) ||
    (await digest(await file.arrayBuffer())) !== target.sourceSha256
  )
    throw new ServiceError(
      "The video changed after player selection. Select the player again.",
      "invalid_target",
    );
  return file;
}
