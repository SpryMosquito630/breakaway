/** Sereno's completion clock and digit keyframes; presentation never awards credit. */
export const COMPLETION_TIMING = Object.freeze({
  settle: 0,
  stats: 500,
  stagger: 650,
  count: 580,
  end: 3200,
});
export type RollingFormat = "number" | "time";
export type RollingColumn = { character: string; radix?: number; positions?: number[] };

export function rollingCharacterWidthUnits(character: string) {
  if (/\d/.test(character)) return 0.64;
  if (character === "%") return 0.95;
  // Breakaway uses IBM Plex Mono: colon/slash need a full monospace cell.
  if (character === ":" || character === "/") return 0.64;
  return 1;
}
export function rollingTextWidthUnits(text: string) {
  return [...text].reduce(
    (sum, character) => sum + rollingCharacterWidthUnits(character),
    0,
  );
}
export function formatRollingValue(
  value: number | null,
  format: RollingFormat = "number",
) {
  if (value === null || !Number.isFinite(value) || value < 0) return "—";
  const number = Math.floor(value);
  return format === "time"
    ? `${Math.floor(number / 60)}:${String(number % 60).padStart(2, "0")}`
    : String(number);
}
/** Bounded ascending keyframes with carries, exactly matching Sereno's 36 samples. */
export function rollingDigitPlan(
  value: number | null,
  format: RollingFormat = "number",
  initialValue = 0,
): { text: string; columns: RollingColumn[] } {
  const text = formatRollingValue(value, format);
  if (text === "—" || value === null) return { text, columns: [] };
  const samples = 36;
  const frames = Array.from({ length: samples + 1 }, (_, index) => {
    const progress = index / samples;
    const count =
      index === samples
        ? Math.floor(value)
        : Math.floor(initialValue + (value - initialValue) * (1 - (1 - progress) ** 1.5));
    return formatRollingValue(count, format).padStart(text.length, "0");
  });
  return {
    text,
    columns: [...text].map((character, index) => {
      if (!/\d/.test(character)) return { character };
      const radix = format === "time" && index === text.length - 2 ? 6 : 10;
      let previous = 0,
        position = 0;
      const positions = frames.map((frame) => {
        const digit = Number(frame[index]);
        position += (digit - previous + radix) % radix;
        previous = digit;
        return position;
      });
      return { character, radix, positions };
    }),
  };
}
