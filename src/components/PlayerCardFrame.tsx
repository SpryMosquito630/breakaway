import { Platform, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

/** The shared forest frame from the player's Progress card. */
export function PlayerCardFrame() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 378 424"
        preserveAspectRatio="none"
        pointerEvents="none"
        {...(Platform.OS === "web"
          ? { "aria-hidden": true }
          : {
              accessibilityElementsHidden: true,
              importantForAccessibility: "no-hide-descendants" as const,
            })}
      >
        <Defs>
          <LinearGradient id="cardForest" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#0A3318" />
            <Stop offset="0.36" stopColor="#050A07" />
            <Stop offset="1" stopColor="#030508" />
          </LinearGradient>
          <LinearGradient id="cardEdge" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#287B31" />
            <Stop offset="0.48" stopColor="#246B30" />
            <Stop offset="1" stopColor="#20582C" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="378" height="424" rx="20" fill="url(#cardForest)" />
        <Path
          d="M-90 424 L150 0 L200 0 L-40 424 Z M10 424 L250 0 L300 0 L60 424 Z M110 424 L350 0 L400 0 L160 424 Z M210 424 L450 0 L500 0 L260 424 Z M310 424 L550 0 L600 0 L360 424 Z"
          fill="#010504"
          opacity={0.28}
        />
        <Rect
          x="0.75"
          y="0.75"
          width="376.5"
          height="422.5"
          rx="19.25"
          fill="none"
          stroke="url(#cardEdge)"
          strokeWidth="2"
        />
        <Rect
          x="2.5"
          y="2.5"
          width="373"
          height="419"
          rx="17.5"
          fill="none"
          stroke="#7BA767"
          strokeOpacity={0.06}
        />
      </Svg>
    </View>
  );
}
