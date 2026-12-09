export type ShotVideoSize = { width: number; height: number };

function validSize(size: ShotVideoSize | null | undefined): size is ShotVideoSize {
  return (
    !!size &&
    Number.isFinite(size.width) &&
    size.width > 0 &&
    Number.isFinite(size.height) &&
    size.height > 0
  );
}

/**
 * iOS ImagePicker reads the returned file's preferredTransform-adjusted size.
 * expo-video's iOS VideoTrack.size is its untransformed AVAssetTrack.naturalSize.
 * A late track event must not turn a displayed landscape clip back into portrait.
 * Saved replays retain the displayed dimensions written by the review screen.
 * No orientation is inferred from the decoder response or a mismatched aspect.
 */
export function shotVideoDisplaySize(
  platform: string,
  sourceDisplaySize: ShotVideoSize | null,
  trackSize: ShotVideoSize | null | undefined,
): ShotVideoSize | null {
  if (platform === "ios" && validSize(sourceDisplaySize)) return sourceDisplaySize;
  if (validSize(trackSize)) return trackSize;
  return validSize(sourceDisplaySize) ? sourceDisplaySize : null;
}
