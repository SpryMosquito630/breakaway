import { memo, useMemo } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { FOX_MOTION } from "../domain/foxMotion";
import { FOX_ART } from "./mascot/foxArtwork";

export type FoxMascotProps = {
  size?: number;
  /** An owner's existing millisecond clock. The mascot never starts its own. */
  clock?: Animated.Value;
  /** Static by default, including while the motion preference is unresolved. */
  still?: boolean;
};

type ArtPart = Exclude<keyof typeof FOX_ART, "defs">;
const ART = Object.fromEntries(
  Object.entries(FOX_ART)
    .filter(([part]) => part !== "defs")
    .map(([part, xml]) => [
      part,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">${FOX_ART.defs}${part === "blink" ? xml.replace('opacity="0"', "") : xml}</svg>`,
    ]),
) as Record<ArtPart, string>;

const Artwork = memo(function Artwork({ part, size }: { part: ArtPart; size: number }) {
  return <SvgXml xml={ART[part]} width={size} height={size} />;
});

/** RN Views carry native-driver transforms; the SVG geometry stays static.
 * This avoids animated SVG transform props unsupported by the native driver. */
function partStyle(name: string, size: number, clock: Animated.Value) {
  const plan = FOX_MOTION[name];
  const factor = size / 600;
  const x = (plan.origin[0] - 300) * factor;
  const y = (plan.origin[1] - 300) * factor;
  const tween = (values: number[]) =>
    clock.interpolate({
      inputRange: plan.inputRange,
      outputRange: values,
      extrapolate: "clamp",
    });
  type NumberMotion = number | Animated.AnimatedInterpolation<number>;
  const transform: Array<
    | { translateX: number }
    | { translateY: NumberMotion }
    | { rotate: Animated.AnimatedInterpolation<string> }
    | { scaleX: NumberMotion }
    | { scaleY: NumberMotion }
    | { scale: NumberMotion }
  > = [{ translateX: x }, { translateY: y }];
  for (const [channel, values] of Object.entries(plan.channels)) {
    if (channel === "rotate")
      transform.push({
        rotate: clock.interpolate({
          inputRange: plan.inputRange,
          outputRange: values!.map((value) => `${value}deg`),
          extrapolate: "clamp",
        }),
      });
    else if (channel === "translateY")
      transform.push({ translateY: tween(values!.map((value) => value * factor)) });
    else if (channel === "scaleX") transform.push({ scaleX: tween(values!) });
    else if (channel === "scaleY") transform.push({ scaleY: tween(values!) });
    else if (channel === "scale") transform.push({ scale: tween(values!) });
  }
  transform.push({ translateX: -x }, { translateY: -y });
  return {
    transform,
    ...(plan.channels.opacity ? { opacity: tween(plan.channels.opacity) } : {}),
  };
}

/** Detailed captain A, shared by Coach and session completion. Decorative only. */
export function FoxMascot({ size = 220, clock, still = true }: FoxMascotProps) {
  const motion = useMemo(
    () =>
      !still && clock
        ? Object.fromEntries(
            Object.keys(FOX_MOTION).map((name) => [name, partStyle(name, size, clock)]),
          )
        : {},
    [clock, size, still],
  );
  const layer = (part: ArtPart) => (
    <Animated.View
      key={part}
      testID={`fox-${part}`}
      style={[styles.layer, { opacity: part === "blink" ? 0 : 1 }, motion[part]]}
    >
      <Artwork part={part} size={size} />
    </Animated.View>
  );
  return (
    <View
      testID="fox-mascot"
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width: size, height: size, alignSelf: "center" }}
    >
      {layer("shadow")}
      <Animated.View testID="fox-body" style={[styles.layer, motion.body]}>
        {layer("tail")}
        {layer("legLeft")}
        {layer("legRight")}
        {layer("shorts")}
        {layer("armLeft")}
        {layer("armRight")}
        {layer("torso")}
        <Animated.View testID="fox-head" style={[styles.layer, motion.head]}>
          <Artwork part="head" size={size} />
          {layer("eyes")}
          {layer("blink")}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 },
});
