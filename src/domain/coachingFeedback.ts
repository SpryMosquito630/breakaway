/**
 * Presentation policy for provider prose, including saved reviews. Never rewrite
 * a mechanic or turn a critical observation into praise. Omit unsuitable complete
 * sentences; evidence timestamps and the original report remain unchanged.
 */
export function directCoachingText(value: string): string {
  return value
    .trim()
    .split(/(?<=[.!?])\s+/u)
    .filter(
      (sentence) =>
        !(
          /\b\d+(?:[.,]\d+)?\s*(?:s\b|secs?\b|seconds?\b|minutes?\b)|\b\d{1,2}:\d{2}\b|\b(?:timestamp|timecode)\b/i.test(
            sentence,
          ) ||
          /\b(?:(?:the|this|selected)\s+)?(?:player|athlete|striker|shooter)\b|\b(?:he|his|she|her)\b/i.test(
            sentence,
          ) ||
          /\b(?:blur\w*|occlu\w*|obscur\w*|camera|footage|uncertain\w*|confidence|unseen)\b|\b(?:not|poorly|unclearly)\s+(?:\w+\s+){0,3}(?:captured|visible|shown)\b|\b(?:cannot|can't|could not)\s+(?:\w+\s+){0,3}(?:see|judge|assess|confirm)\b|\b(?:limited|sparse)\s+(?:\w+\s+){0,2}(?:views?|frames?|evidence)\b/i.test(
            sentence,
          )
        ),
    )
    .join(" ");
}
