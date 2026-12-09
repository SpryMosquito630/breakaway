import type { leagueTiers } from "./practiceLeague";

export type LeagueTier = (typeof leagueTiers)[number];

/** Static Metro references keep each existing weekly tier available offline.
 * The core artwork identifies the tier; no visual division is awarded here.
 */
export const leagueEmblems: Readonly<Record<LeagueTier, number>> = Object.freeze({
  Bronze: require("../../assets/leagues/divisions-v1/bronze-i.png"),
  Silver: require("../../assets/leagues/divisions-v1/silver-i.png"),
  Gold: require("../../assets/leagues/divisions-v1/gold-i.png"),
  Sapphire: require("../../assets/leagues/divisions-v1/sapphire-i.png"),
  Ruby: require("../../assets/leagues/divisions-v1/ruby-i.png"),
  Emerald: require("../../assets/leagues/divisions-v1/emerald-i.png"),
  Amethyst: require("../../assets/leagues/divisions-v1/amethyst-iii.png"),
  Diamond: require("../../assets/leagues/divisions-v1/diamond-iii.png"),
  Summit: require("../../assets/leagues/divisions-v1/summit-iii.png"),
});
