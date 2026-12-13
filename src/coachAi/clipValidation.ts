const MAX_CLIP_SECONDS = 30;
// Preserve the picker metadata tolerance at the advertised duration boundary.
const PICKER_DURATION_TOLERANCE_MS = 50;

/** Shared by preflight validation, recording and the pre-picker requirements. */
export function clipLimits(hosted: boolean) {
  const maxMegabytes = hosted ? 25 : 50;
  return {
    maxMegabytes,
    maxBytes: maxMegabytes * 1024 * 1024,
    maxDurationSeconds: MAX_CLIP_SECONDS,
    maxDurationMilliseconds: MAX_CLIP_SECONDS * 1000 + PICKER_DURATION_TOLERANCE_MS,
  };
}

/** A clip must be replaced or trimmed; repeating an analysis request cannot fix it. */
export class ClipValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClipValidationError";
  }
}
