import type { leagueTiers } from "./practiceLeague";

export type LeagueTier = (typeof leagueTiers)[number];

/** Shared neutral artwork keeps unreached tier identities hidden. */
export const lockedLeagueEmblem: number = require("../../assets/leagues/states/locked-league-v1.png");

/** Static Metro references keep each existing weekly tier available offline.
 * Each tier uses its most advanced artwork; no visual division is awarded here.
 */
export const leagueEmblems: Readonly<Record<LeagueTier, number>> = Object.freeze({
  Bronze: require("../../assets/leagues/divisions-v1/bronze-iii.png"),
  Silver: require("../../assets/leagues/divisions-v1/silver-iii.png"),
  Gold: require("../../assets/leagues/divisions-v1/gold-iii.png"),
  Sapphire: require("../../assets/leagues/divisions-v1/sapphire-iii.png"),
  Ruby: require("../../assets/leagues/divisions-v1/ruby-iii.png"),
  Emerald: require("../../assets/leagues/divisions-v1/emerald-iii.png"),
  Amethyst: require("../../assets/leagues/divisions-v1/amethyst-iii.png"),
  Diamond: require("../../assets/leagues/divisions-v1/diamond-iii.png"),
  Summit: require("../../assets/leagues/divisions-v1/summit-iii.png"),
});
