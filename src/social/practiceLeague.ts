/** Demo identities have no account, follow edges, shared rank or competition awards. */
export type PracticePlayer = { id: string; number: number; kind: "demo" };
export const practicePlayers: readonly PracticePlayer[] = Array.from(
  { length: 10 },
  (_, index) => ({
    id: `demo-${String(index + 1).padStart(2, "0")}`,
    number: index + 1,
    kind: "demo",
  }),
);
export const leagueTiers = [
  "Bronze",
  "Silver",
  "Gold",
  "Sapphire",
  "Ruby",
  "Emerald",
  "Amethyst",
  "Diamond",
  "Summit",
] as const;

/** Server IDs are permanent; retiring a tier must never shift a player's league. */
export const leagueTierIds = [1, 2, 3, 5, 6, 7, 8, 9, 10] as const;
export function leagueTierForId(id: number) {
  // Old responses may still contain retired tier 4 until backend retirement runs.
  const activeId = id === 4 ? 5 : id;
  const index = leagueTierIds.findIndex((tierId) => tierId === activeId);
  return index < 0 ? undefined : leagueTiers[index];
}
export function leagueTierId(tier: (typeof leagueTiers)[number]) {
  return leagueTierIds[leagueTiers.indexOf(tier)];
}
export function leagueTierIndexForId(id: number) {
  const tier = leagueTierForId(id);
  return tier === undefined ? -1 : leagueTiers.indexOf(tier);
}
function hash(input: string) {
  let value = 2166136261;
  for (const char of input) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}
export function practicePlayerXP(id: string, weekStart: string, now = new Date()) {
  if (!practicePlayers.some((player) => player.id === id)) return 0;
  const fraction = Math.max(
    0,
    Math.min(1, (now.getTime() - Date.parse(weekStart)) / (7 * 86400000)),
  );
  return Math.floor((50 + (hash(`${weekStart}:${id}`) % 351)) * fraction);
}
export type LeagueLedger = {
  version: 1;
  tier: number;
  topThree: number;
  settledThrough: string | null;
  weeks: { start: string; rank: number; xp: number; tier: number }[];
};
/** Until shared weekly finishes are supplied, no demo placement creates a league trophy. */
export const initialLeagueLedger = (): LeagueLedger => ({
  version: 1,
  tier: 0,
  topThree: 0,
  settledThrough: null,
  weeks: [],
});
