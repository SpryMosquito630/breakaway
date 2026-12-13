import { systemFontFamily } from "../theme/typography";
import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useState } from "react";
import { ChevronRight } from "lucide-react-native";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTheme } from "./ui";
import {
  estimateShotSpeed,
  shotSpeedReducer,
  type ShotSpeedMeasurement,
} from "../domain/shotSpeed";
import { haptic } from "../utils/haptics";

export function ShotSpeed({
  duration,
  usable,
  markTime,
  kickingFoot,
  measurement,
  onChange,
}: {
  measurement: ShotSpeedMeasurement;
  onChange: (value: ShotSpeedMeasurement) => void;
  kickingFoot?: "left" | "right" | null;
  duration: number;
  usable: boolean;
  /** Pause and read the player clock at the instant the user marks a point. */
  markTime: () => number;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const [open, setOpen] = useState(false);
  const dispatch = (action: Parameters<typeof shotSpeedReducer>[1]) =>
    onChange(shotSpeedReducer(measurement, action));
  const result = estimateShotSpeed(measurement, usable ? duration : 0);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={format(
          "Shot speed, {0}. Set distance and timing.",
          result.kmh === null
            ? copy("not measured")
            : format("{0} kilometres per hour, estimated average", result.kmh.toFixed(0)),
        )}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptic("selection");
          setOpen(true);
        }}
        style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.78 : 1 }]}
      >
        <Text style={s.sectionLabel}>{copy("Shot speed")}</Text>
        <View style={styles.reading}>
          <Text
            accessibilityLiveRegion="polite"
            style={[result.kmh === null ? styles.empty : styles.value, { color: C.ink }]}
          >
            {result.kmh === null ? copy("Not measured") : result.kmh.toFixed(0)}
          </Text>
          {result.kmh !== null ? (
            <Text style={[styles.unit, { color: C.muted }]}>km/h</Text>
          ) : null}
        </View>
        <View style={styles.action}>
          <Text style={[styles.caption, { color: C.muted }]}>
            {result.kmh === null ? copy("Measure manually") : copy("Manual estimate")}
          </Text>
          <ChevronRight size={14} color={C.muted} aria-hidden={true} />
        </View>
        {kickingFoot ? (
          <Text style={[styles.caption, { color: C.muted }]}>
            {kickingFoot === "left" ? copy("Left foot") : copy("Right foot")}
          </Text>
        ) : null}
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.shade}>
          <Pressable
            accessible={false}
            onPress={() => setOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={() => setOpen(false)}
            style={[styles.sheet, { backgroundColor: C.bg }]}
          >
            <View style={[s.row, styles.header]}>
              <Text accessibilityRole="header" style={s.h2}>
                {copy("Shot speed")}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy("Close shot speed setup")}
                onPress={() => setOpen(false)}
                style={styles.reset}
              >
                <Text style={[s.h3, { color: C.green }]}>{copy("Done")}</Text>
              </Pressable>
            </View>
            <ScrollView
              automaticallyAdjustKeyboardInsets
              keyboardShouldPersistTaps="handled"
              style={styles.scroll}
              contentContainerStyle={styles.setup}
            >
              <Text style={s.h3}>
                {copy("Estimated average · manual distance and timing")}
              </Text>
              <Text style={s.small}>
                {copy(
                  "Measure between two visible points on a straight ball flight. Curves and lobs can understate speed. Pause at the first point, open this tile and mark Start. Repeat for End. Marking returns to the replay.",
                )}
              </Text>
              <Text style={s.h3}>{copy("Distance between points (m)")}</Text>
              <TextInput
                accessibilityLabel={copy(
                  "Measured distance between ball positions in metres",
                )}
                value={measurement.distance}
                maxLength={40}
                onChangeText={(value) => dispatch({ type: "distance", value })}
                keyboardType="decimal-pad"
                placeholder={copy("Metres")}
                placeholderTextColor={C.muted}
                style={s.input}
              />
              <View style={styles.marks}>
                {(["start", "end"] as const).map((type) => (
                  <Pressable
                    key={type}
                    accessibilityRole="button"
                    accessibilityLabel={format(
                      "Mark {0} at current video time",
                      locale === "es"
                        ? copy(type === "start" ? "Start" : "End").toLowerCase()
                        : type,
                    )}
                    accessibilityState={{ disabled: !usable }}
                    disabled={!usable}
                    onPress={() => {
                      const time = markTime();
                      dispatch({ type, time });
                      setOpen(false);
                      haptic("selection");
                    }}
                    style={({ pressed }) => [
                      styles.mark,
                      {
                        borderColor: C.lineStrong,
                        backgroundColor: C.white,
                        opacity: !usable ? 0.4 : pressed ? 0.65 : 1,
                      },
                    ]}
                  >
                    <Text style={s.h3}>
                      {type === "start" ? copy("Start") : copy("End")}
                    </Text>
                    <Text style={s.small}>
                      {measurement[type] === null
                        ? copy("Not marked")
                        : `${measurement[type].toFixed(2)} s`}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text accessibilityLiveRegion="polite" style={s.small}>
                {result.kmh === null
                  ? statusCopy(result.message)
                  : format(
                      "{0} s between marks",
                      (measurement.end! - measurement.start!).toFixed(2),
                    )}
              </Text>
              <View style={s.row}>
                <Text style={[s.small, styles.explanation]}>
                  {copy(
                    "Distance ÷ elapsed time × 3.6. Estimates depend on your measurements.",
                  )}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={copy("Reset speed measurement")}
                  onPress={() => {
                    dispatch({ type: "reset" });
                    haptic("selection");
                  }}
                  style={styles.reset}
                >
                  <Text style={[s.small, { color: C.ink }]}>{copy("Reset")}</Text>
                </Pressable>
              </View>
              <Text style={s.small}>
                {copy("Measurements are saved with this replay.")}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 96,
    gap: 6,
    paddingVertical: 12,
  },
  reading: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 5,
    minHeight: 34,
  },
  value: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    fontSize: 28,
    lineHeight: 34,
  },
  empty: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 18,
    lineHeight: 26,
  },
  unit: {
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontSize: 13,
    lineHeight: 20,
  },
  action: { flexDirection: "row", alignItems: "center", gap: 2, flexWrap: "wrap" },
  caption: {
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontSize: 12,
    lineHeight: 18,
    flexShrink: 1,
  },
  shade: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  sheet: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "85%",
    borderRadius: 16,
    overflow: "hidden",
  },
  header: { paddingHorizontal: 20, paddingTop: 8 },
  scroll: { flexGrow: 0 },
  setup: { gap: 12, padding: 20, paddingTop: 8 },
  marks: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  mark: {
    flex: 1,
    minWidth: 110,
    minHeight: 64,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 12,
  },
  reset: { minHeight: 48, paddingHorizontal: 12, justifyContent: "center" },
  explanation: { flex: 1 },
});
