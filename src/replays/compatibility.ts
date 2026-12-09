/** These checks use decoded metadata, never a filename or a guessed codec. */
export function replayMetadataIssue(
  duration: number,
  width: number,
  height: number,
): string {
  if (!Number.isFinite(duration) || duration <= 0)
    return "This video has no readable duration. Export a new copy from Photos or your video editor, then choose it again.";
  if (duration > 30.05)
    return `This clip is ${duration.toFixed(1)} seconds. Trim it to 30 seconds or less in Photos or your video editor, then choose it again.`;
  if (![width, height].every(Number.isFinite) || Math.min(width, height) < 16)
    return "This video's frame dimensions could not be read. Export a new copy, then choose it again.";
  if (width * height > 4096 * 2160)
    return `This video is ${Math.round(width)} × ${Math.round(height)} pixels. Export at 1080p or lower, then choose it again for analysis.`;
  return "";
}
export const replayPlaybackError =
  "This video could not be played on this device. Try playing the original in Photos. If it plays there, export a new H.264 MP4 copy and choose it again.";
