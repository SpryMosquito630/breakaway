import { Animated, StyleSheet, Text, View } from "react-native";
import {
  COMPLETION_TIMING,
  formatRollingValue,
  rollingTextWidthUnits,
  type RollingFormat,
} from "../../domain/completionMotion";
import { systemFontFamily } from "../../theme/typography";
import { RollingDigits } from "./RollingDigits";
import { CompletionStatIcon, CompletionStatSpark } from "./CompletionStatIcon";
export type StatPalette = {
  surface: string;
  border: string;
  cap: string;
  capInk: string;
  icon: string;
  ink: string;
  halo: string;
  tone: string;
};
export type StatLayout = ReturnType<typeof completionStatLayout>;
export function completionStatLayout(width: number, fontScale = 1, count = 3) {
  const safeFontScale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const narrow = width < 360;
  const stacked = safeFontScale > 1.35 || width < 300 || (narrow && safeFontScale > 1.1);
  const gap = stacked ? 12 : narrow ? 10 : 18;
  const availableWidth = Math.min(width - (narrow ? 44 : 56), 460);
  const cardWidth = stacked
    ? availableWidth
    : (availableWidth - (count - 1) * gap) / count;
  const fontSize = narrow && !stacked ? 18 : 22;
  const labelLineHeight = 14;
  const capHeight = stacked
    ? Math.max(24, Math.ceil(labelLineHeight * safeFontScale) + 6)
    : 24;
  const valueHeight = Math.ceil(Math.ceil(fontSize * 1.3) * safeFontScale);
  const cardHeight = stacked ? Math.max(96, capHeight + valueHeight + 10) : 96;
  return {
    narrow,
    stacked,
    gap,
    cardWidth,
    fontSize,
    labelLineHeight,
    capHeight,
    cardHeight,
    fontScale: safeFontScale,
    availableWidth,
  };
}
const interpolate = <T extends number | string>(
  clock: Animated.Value,
  inputRange: number[],
  outputRange: T[],
) => clock.interpolate<T>({ inputRange, outputRange, extrapolate: "clamp" });
export function PracticeCompletionStat({
  label,
  caption = label,
  value,
  format = "number",
  suffix = "",
  icon,
  clock,
  index,
  still,
  palette,
  layout,
}: {
  label: string;
  caption?: string;
  value: number | null;
  format?: RollingFormat;
  suffix?: string;
  icon: "flash" | "locate" | "time";
  clock: Animated.Value;
  index: number;
  still: boolean;
  palette: StatPalette;
  layout: StatLayout;
}) {
  const {
    narrow,
    stacked,
    cardWidth,
    fontSize,
    labelLineHeight,
    capHeight,
    cardHeight,
    fontScale,
  } = layout;
  const start = COMPLETION_TIMING.stats + index * COMPLETION_TIMING.stagger;
  const finalText = formatRollingValue(value, format) + suffix;
  const numberWidth = cardWidth - (stacked ? 72 : narrow ? 36 : 48);
  const numberUnits = rollingTextWidthUnits(finalText);
  const renderedNumberWidth =
    numberUnits * Math.min(fontSize * fontScale, numberWidth / Math.max(1, numberUnits));
  const iconCenterOffset = (renderedNumberWidth + (narrow ? 3 : 5)) / 2;
  const page = palette.surface;
  const borderColor = palette.border;
  const capColor = palette.cap;
  const iconColor = palette.icon;
  const numericColor = palette.ink;
  const haloColor = palette.halo;
  const shape = still
    ? {}
    : {
        opacity: interpolate(clock, [start + 300, start + 430], [0, 1]),
        transform: [
          { translateY: interpolate(clock, [start + 300, start + 580], [8, 0]) },
          {
            scaleY: interpolate(
              clock,
              [start + 300, start + 500, start + 580],
              [0.73, 1.04, 1],
            ),
          },
          {
            scaleX: interpolate(
              clock,
              [start + 300, start + 500, start + 580],
              [1, 1.035, 1],
            ),
          },
        ],
      };
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${finalText}`}
      testID={`completion-stat-${index}`}
      style={[
        styles.stat,
        stacked
          ? {
              flexGrow: 0,
              flexShrink: 0,
              flexBasis: "auto",
              width: "100%",
              height: cardHeight,
              minHeight: cardHeight,
            }
          : { flex: 1 },
      ]}
    >
      {!still && (
        <Animated.View
          pointerEvents="none"
          accessible={false}
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.statHalo,
            {
              borderColor: haloColor,
              opacity: interpolate(
                clock,
                [start + 500, start + 650, start + 810, start + 1050],
                [0, 0.8, 0.8, 0],
              ),
              transform: [
                {
                  scale: interpolate(
                    clock,
                    [start + 500, start + 700, start + 1050],
                    [0.95, 1.08, 1.12],
                  ),
                },
              ],
            },
          ]}
        />
      )}
      {!still && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.statCapsule,
            stacked && { top: capHeight - 2, height: cardHeight - capHeight - 5 },
            {
              backgroundColor: page,
              borderColor,
              opacity: interpolate(
                clock,
                [start - 50, start + 60, start + 300, start + 500],
                [0, 1, 1, 0],
              ),
              transform: [{ scaleX: 1 }],
            },
          ]}
        />
      )}
      <Animated.View
        pointerEvents="none"
        testID={`completion-card-frame-${index}`}
        style={[
          styles.statFrame,
          stacked && { height: cardHeight },
          { backgroundColor: capColor, borderColor },
          shape,
        ]}
      >
        <View
          style={[
            styles.statInnerBody,
            stacked && { top: capHeight, height: cardHeight - capHeight - 5 },
            { backgroundColor: page },
          ]}
        />
        <View style={[styles.statCap, stacked && { height: capHeight }]}>
          <Text
            allowFontScaling
            style={[
              styles.statLabel,
              stacked && { lineHeight: labelLineHeight },
              { color: palette.capInk },
            ]}
          >
            {caption}
          </Text>
        </View>
      </Animated.View>
      <View
        style={[
          styles.statValueRow,
          narrow && { paddingHorizontal: 4, gap: 3 },
          stacked && { top: capHeight + 2 },
        ]}
      >
        <Animated.View
          style={
            !still
              ? {
                  opacity: interpolate(
                    clock,
                    [index === 0 ? 0 : start - 150, index === 0 ? 70 : start - 80],
                    [0, 1],
                  ),
                  transform: [
                    {
                      translateX: interpolate(
                        clock,
                        [start, start + 100],
                        [iconCenterOffset, 0],
                      ),
                    },
                    {
                      scale: interpolate(
                        clock,
                        [index === 0 ? 0 : start - 150, start + 80],
                        [0.55, 1],
                      ),
                    },
                  ],
                }
              : undefined
          }
        >
          <CompletionStatIcon
            kind={icon}
            size={narrow ? 20 : 24}
            color={iconColor}
            tone={palette.tone}
          />
        </Animated.View>
        <Animated.View
          style={
            !still
              ? { opacity: interpolate(clock, [start, start + 100], [0, 1]) }
              : undefined
          }
        >
          <RollingDigits
            value={value}
            format={format}
            suffix={suffix}
            clock={clock}
            start={start}
            duration={COMPLETION_TIMING.count}
            still={still}
            color={numericColor}
            fontSize={fontSize}
            fontScale={fontScale}
            maxWidth={numberWidth}
          />
        </Animated.View>
      </View>
      {!still && (
        <>
          <View
            pointerEvents="none"
            accessible={false}
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.statShineClip, stacked && { height: cardHeight }]}
          >
            <Animated.View
              style={[
                styles.statShine,
                {
                  opacity: interpolate(
                    clock,
                    [start + 850, start + 940, start + 1200],
                    [0, 0.35, 0],
                  ),
                  transform: [
                    {
                      translateX: interpolate(
                        clock,
                        [start + 850, start + 1200],
                        [-cardWidth, cardWidth * 1.7],
                      ),
                    },
                    { rotate: "45deg" },
                  ],
                },
              ]}
            >
              <View style={styles.secondShine} />
            </Animated.View>
          </View>
          {index === 0 &&
            [
              [-3, 19],
              [cardWidth - 12, 24],
              [cardWidth * 0.66, 85],
              [10, 83],
            ].map(([left, top], particle) => (
              <Animated.View
                key={particle}
                pointerEvents="none"
                accessible={false}
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[
                  styles.statParticle,
                  {
                    left,
                    top,
                    opacity: interpolate(
                      clock,
                      [start + 40, start + 180, start + 430, start + 650],
                      [0, 1, 1, 0],
                    ),
                    transform: [
                      {
                        translateY: interpolate(
                          clock,
                          [start + 40, start + 650],
                          [4, -9],
                        ),
                      },
                      { rotate: `${particle * 12 - 15}deg` },
                    ],
                  },
                ]}
              >
                <CompletionStatIcon
                  kind="flash"
                  size={11}
                  color={iconColor}
                  tone={palette.tone}
                />
              </Animated.View>
            ))}
          {[
            [cardWidth - 14, -11],
            [-8, 100],
          ].map(([left, top], particle) => (
            <Animated.View
              key={`star-${particle}`}
              pointerEvents="none"
              accessible={false}
              aria-hidden
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.statParticle,
                {
                  left,
                  top,
                  opacity: interpolate(
                    clock,
                    [start + 520, start + 690, start + 1050],
                    [0, 1, 0],
                  ),
                  transform: [
                    {
                      scale: interpolate(
                        clock,
                        [start + 520, start + 850, start + 1050],
                        [0.6, 1.2, 0.9],
                      ),
                    },
                  ],
                },
              ]}
            >
              <CompletionStatSpark size={17} color={iconColor} />
            </Animated.View>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { minWidth: 0, height: 96 },
  statCapsule: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 22,
    height: 67,
    borderRadius: 31,
    borderWidth: 2.5,
  },
  // Explicit height also keeps the native animated frame from collapsing.
  statFrame: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: 96,
    borderWidth: 2.5,
    borderRadius: 16,
    overflow: "hidden",
  },
  statHalo: {
    position: "absolute",
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderWidth: 6,
    borderRadius: 20,
  },
  statCap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  statInnerBody: {
    position: "absolute",
    top: 24,
    left: 0,
    right: 0,
    height: 67,
    borderRadius: 12,
  },
  statLabel: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 11,
    textTransform: "uppercase",
    color: "#FFFFFF",
    textAlign: "center",
  },
  statValueRow: {
    position: "absolute",
    top: 26,
    bottom: 2,
    left: 2,
    right: 2,
    paddingHorizontal: 7,
    flexDirection: "row",
    gap: 5,
    justifyContent: "center",
    alignItems: "center",
  },
  statParticle: { position: "absolute" },
  statShineClip: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: 96,
    overflow: "hidden",
    borderRadius: 17,
  },
  statShine: {
    position: "absolute",
    top: -25,
    height: 150,
    width: 15,
    backgroundColor: "#FFFFFF",
  },
  secondShine: {
    position: "absolute",
    top: 0,
    left: 23,
    width: 6,
    height: 150,
    backgroundColor: "#FFFFFF",
  },
});
