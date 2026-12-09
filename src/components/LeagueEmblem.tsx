import { memo, useId } from "react";
import { Image as NativeImage, Platform } from "react-native";
import { Image } from "expo-image";
import Svg, { Defs, FeColorMatrix, Filter, Image as SvgImage } from "react-native-svg";
import { leagueEmblems, type LeagueTier } from "../social/leagueEmblems";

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
  const instanceId = useId();
  const filterId = `league-gray-${instanceId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const source = leagueEmblems[tier];
  if (locked) {
    // Desaturate RGB, preserving each tier's shape, shading and original alpha.
    // RN Web has no resolveAssetSource; its bundled source already supplies a URI.
    const resolved =
      typeof NativeImage.resolveAssetSource === "function"
        ? NativeImage.resolveAssetSource(source) || source
        : source;
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 512 512"
        {...(Platform.OS === "web"
          ? { "aria-hidden": true as const, focusable: false }
          : { accessible: false, importantForAccessibility: "no" as const })}
        opacity={0.55}
        pointerEvents="none"
      >
        <Defs>
          <Filter id={filterId} x="0%" y="0%" width="100%" height="100%">
            <FeColorMatrix type="saturate" values="0" />
          </Filter>
        </Defs>
        <SvgImage
          href={resolved}
          x={0}
          y={0}
          width={512}
          height={512}
          preserveAspectRatio="xMidYMid meet"
          filter={`url(#${filterId})`}
        />
      </Svg>
    );
  }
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
