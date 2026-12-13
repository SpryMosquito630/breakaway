import React, { useState } from "react";
import { Animated, View } from "react-native";
import { CompletionStatSpark } from "./CompletionStatIcon";

const HEIGHT = 320;
const PIECES = Array.from({ length: 32 }, (_, index) => ({
  side: index % 2 ? 1 : -1,
  spread: 0.16 + ((index * 7) % 13) / 45,
  lift: 58 + ((index * 17) % 65),
  delay: 150 + (index % 8) * 28,
  size: 5 + (index % 4) * 2,
  star: index % 6 === 0,
}));

/** Decorative overlay for a relative, 320px-high completion stage. Owns no clock. */
export function CompletionConfetti({
  clock,
  still,
  colors,
}: {
  clock: Animated.Value;
  still: boolean;
  colors: string[];
}) {
  const [width, setWidth] = useState(0);
  if (still || !clock) return null;
  const tween = <T extends number | string>(inputRange: number[], outputRange: T[]) =>
    clock.interpolate<T>({ inputRange, outputRange, extrapolate: "clamp" });

  return (
    <View
      testID="completion-confetti"
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      onLayout={({ nativeEvent }) => {
        const nextWidth = nativeEvent.layout.width;
        if (nextWidth > 0 && nextWidth !== width) setWidth(nextWidth);
      }}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: HEIGHT,
        overflow: "hidden",
      }}
    >
      {width > 0 &&
        PIECES.map((piece, index) => {
          const { delay, side, spread, lift, star } = piece;
          const end = 2520 + (index % 8) * 45;
          const size = piece.size;
          const color = colors[(index * 7 + Math.floor(index / 3)) % colors.length];
          return (
            <Animated.View
              key={index}
              testID="completion-confetti-piece"
              accessible={false}
              aria-hidden
              style={{
                position: "absolute",
                left: width / 2 - size / 2,
                top: HEIGHT / 2,
                width: size,
                height: star ? size : size * 0.55,
                opacity: tween([delay, delay + 90, end - 450, end], [0, 1, 1, 0]),
                transform: [
                  {
                    translateX: tween(
                      [delay, delay + 700, end],
                      [0, side * width * spread * 0.78, side * width * spread],
                    ),
                  },
                  {
                    translateY: tween(
                      [delay, delay + 650, delay + 1100, end],
                      [0, -lift, -lift + 18, 145],
                    ),
                  },
                  {
                    rotate: tween(
                      [delay, end],
                      [`${index * 31}deg`, `${index * 31 + side * 280}deg`],
                    ),
                  },
                ],
                ...(star
                  ? {}
                  : {
                      backgroundColor: color,
                      borderRadius: index % 3 === 0 ? size : 1.5,
                    }),
              }}
            >
              {star && <CompletionStatSpark size={size} color={color} />}
            </Animated.View>
          );
        })}
    </View>
  );
}
