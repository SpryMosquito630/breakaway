import { useMemo } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import {
  rollingCharacterWidthUnits,
  rollingDigitPlan,
  rollingTextWidthUnits,
  type RollingColumn,
  type RollingFormat,
} from "../../domain/completionMotion";

type Clock = Animated.Value;
type DigitProps = {
  column: RollingColumn & { radix: number; positions: number[] };
  clock: Clock;
  start: number;
  duration: number;
  fontSize: number;
  lineHeight: number;
  scaledLineHeight: number;
  digitWidth: number;
  color: string;
  index: number;
};
function DigitColumn({
  column,
  clock,
  start,
  duration,
  fontSize,
  lineHeight,
  scaledLineHeight,
  digitWidth,
  color,
  index,
}: DigitProps) {
  const translateY = useMemo(() => {
    const travel = clock.interpolate({
      inputRange: column.positions.map(
        (_, frame) => start + (duration * frame) / (column.positions.length - 1),
      ),
      outputRange: column.positions,
      extrapolate: "clamp",
    });
    return Animated.multiply(Animated.modulo(travel, column.radix), -scaledLineHeight);
  }, [clock, column, start, duration, scaledLineHeight]);
  return (
    <View
      testID={`rolling-digit-${index}`}
      style={{
        width: digitWidth,
        height: scaledLineHeight,
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      <Animated.View style={{ transform: [{ translateY }] }}>
        {Array.from({ length: column.radix * 2 }, (_, row) => (
          <Text
            key={row}
            allowFontScaling
            style={[
              styles.text,
              {
                color,
                fontSize,
                lineHeight,
                width: digitWidth,
                height: scaledLineHeight,
              },
            ]}
          >
            {row % column.radix}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/** Decorative native digit strips; the stat announces the stable final value.
 * The drill denominator is a static suffix so only completed work counts up. */
export function RollingDigits({
  value,
  format = "number",
  clock,
  start = 0,
  duration = 580,
  still = false,
  color,
  fontSize = 23,
  fontScale = 1,
  maxWidth = Infinity,
  initialValue = 0,
  suffix = "",
}: {
  value: number | null;
  format?: RollingFormat;
  clock: Clock;
  start?: number;
  duration?: number;
  still?: boolean;
  color: string;
  fontSize?: number;
  fontScale?: number;
  maxWidth?: number;
  initialValue?: number;
  suffix?: string;
}) {
  const plan = useMemo(
    () => rollingDigitPlan(value, format, initialValue),
    [value, format, initialValue],
  );
  const text = plan.text + suffix;
  const units = rollingTextWidthUnits(text);
  const safeFontScale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const scaledSize = Math.min(fontSize * safeFontScale, maxWidth / Math.max(1, units));
  const size = scaledSize / safeFontScale;
  const lineHeight = Math.ceil(size * 1.3);
  const scaledLineHeight = Math.ceil(lineHeight * safeFontScale);
  const digitWidth = scaledSize * rollingCharacterWidthUnits("0");
  if (still || !plan.columns.length)
    return (
      <Text
        numberOfLines={1}
        allowFontScaling
        style={[
          styles.text,
          { color, fontSize: size, lineHeight, width: units * scaledSize },
        ]}
      >
        {text}
      </Text>
    );
  return (
    <View
      testID="rolling-digits"
      accessible={false}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { width: units * scaledSize, height: scaledLineHeight }]}
    >
      {plan.columns.map((column, index) =>
        column.radix && column.positions ? (
          <DigitColumn
            key={index}
            column={column as DigitProps["column"]}
            clock={clock}
            start={start}
            duration={duration}
            fontSize={size}
            lineHeight={lineHeight}
            scaledLineHeight={scaledLineHeight}
            digitWidth={digitWidth}
            color={color}
            index={index}
          />
        ) : (
          <Text
            key={index}
            testID={`rolling-separator-${index}`}
            allowFontScaling
            numberOfLines={1}
            style={[
              styles.text,
              {
                color,
                fontSize: size,
                lineHeight,
                width: scaledSize * rollingCharacterWidthUnits(column.character),
                height: scaledLineHeight,
                flexShrink: 0,
              },
            ]}
          >
            {column.character}
          </Text>
        ),
      )}
      {suffix ? (
        <Text
          testID="rolling-static-suffix"
          allowFontScaling
          numberOfLines={1}
          style={[
            styles.text,
            {
              color,
              fontSize: size,
              lineHeight,
              width: scaledSize * rollingTextWidthUnits(suffix),
              height: scaledLineHeight,
              flexShrink: 0,
            },
          ]}
        >
          {suffix}
        </Text>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", flexShrink: 0 },
  text: {
    fontFamily: "IBMPlexMono_500Medium",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
    includeFontPadding: false,
  },
});
