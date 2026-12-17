import { memo } from "react";
import { Image } from "expo-image";
import {
  leagueEmblems,
  lockedLeagueEmblem,
  type LeagueTier,
} from "../social/leagueEmblems";

/** Decorative artwork: the containing league control supplies its name and status. */
export const LeagueEmblem = memo(function LeagueEmblem({
  tier,
  size = 64,
  locked = false,
}: {
  tier: LeagueTier;
  size?: number;
  locked?: boolean;
}) {
  // Every unreached league uses the approved shared art, without resolving its tier art.
  const source = locked ? lockedLeagueEmblem : leagueEmblems[tier];
  return (
    <Image
      source={source}
      contentFit="contain"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      accessibilityIgnoresInvertColors
      transition={0}
      style={{ width: size, height: size }}
    />
  );
});
