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
export type LeagueLedger = {
  version: 1;
  tier: number;
  topThree: number;
  settledThrough: string | null;
  weeks: { start: string; rank: number; xp: number; tier: number }[];
};
/** Only shared weekly finishes may create a league trophy. */
export const initialLeagueLedger = (): LeagueLedger => ({
  version: 1,
  tier: 0,
  topThree: 0,
  settledThrough: null,
  weeks: [],
});
