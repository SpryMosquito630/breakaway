import { useLocale } from "../i18n/LocaleProvider";
import {
  progressText,
  progressTemplate,
  presentAssessmentProtocol,
  skillNames,
  type ProgressCopyKey,
} from "../i18n/progressCopy";
import { formatNumber } from "../i18n/catalog";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { createSheetPresence } from "../domain/sheetPresence";
import { ArrowDownRight, ArrowUpRight, Minus, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { type AssessmentSkill } from "../domain/assessments";
import type { skillProfile } from "../domain/skillProfile";
import { Button, IconButton, useTheme } from "./ui";

type Result = ReturnType<typeof skillProfile>["skills"][number];
export function SkillHistorySheet({
  skill: requestedSkill,
  onClose,
  onAssess,
}: {
  skill: Result | undefined;
  onClose: () => void;
  onAssess: (id: AssessmentSkill) => void;
}) {
  const { locale } = useLocale();
  const text = (key: ProgressCopyKey) => progressText(key, locale);
  const { C, s } = useTheme();
  const inset = useSafeAreaInsets();
  const [retainedSkill, setRetainedSkill] = useState(requestedSkill);
  const [sheetHeight, setSheetHeight] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  const visibility = useRef(new Animated.Value(0)).current;
  const presence = useRef(createSheetPresence()).current;
  const open = !!requestedSkill;
  const skill = requestedSkill ?? retainedSkill;
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReducedMotion(enabled);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReducedMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  useLayoutEffect(() => {
    if (requestedSkill) setRetainedSkill(requestedSkill);
  }, [requestedSkill]);
  useLayoutEffect(() => {
    const finish = presence.begin(open);
    if (open && !sheetHeight) return () => presence.cancel();
    const animation = Animated.timing(visibility, {
      toValue: open ? 1 : 0,
      duration: reducedMotion ? 160 : open ? 260 : 200,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start(({ finished }) => {
      if (finish(finished)) setRetainedSkill(undefined);
    });
    return () => {
      presence.cancel();
      animation.stop();
    };
  }, [open, sheetHeight, reducedMotion, presence, visibility]);
  if (!skill) return null;
  const protocol = presentAssessmentProtocol(skill.id, locale);
  const delta = skill.delta;
  const DeltaIcon =
    delta === null || delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const deltaColor =
    delta === null || delta === 0 ? C.muted : delta > 0 ? C.green : C.danger;
  const date = (value: string) =>
    new Date(value).toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const rawValue = (value: number) =>
    protocol.measure === "seconds"
      ? `${formatNumber(Number(value.toFixed(2)), locale)} s`
      : formatNumber(value, locale);
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.shade} pointerEvents={open ? "auto" : "none"}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.45)", opacity: visibility },
          ]}
        />
        <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            {
              backgroundColor: C.bg,
              paddingBottom: Math.max(inset.bottom, 20),
              opacity: visibility,
              transform: [
                {
                  translateY: reducedMotion
                    ? 0
                    : visibility.interpolate({
                        inputRange: [0, 1],
                        outputRange: [sheetHeight, 0],
                      }),
                },
              ],
            },
          ]}
        >
          <View style={[s.row, { gap: 12 }]}>
            <Text accessibilityRole="header" style={[s.h2, { flex: 1 }]}>
              {locale === "es" ? skillNames[skill.id] : skill.name}
            </Text>
            <IconButton
              icon={X}
              label={progressTemplate(
                "close",
                { name: locale === "es" ? skillNames[skill.id] : skill.name },
                locale,
              )}
              onPress={onClose}
            />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.content}>
            <View style={[s.row, { alignItems: "baseline", gap: 12 }]}>
              <Text style={[styles.score, { color: C.ink }]}>
                {skill.rating ?? "—"}
                <Text style={[s.small, { color: C.muted }]}> /100</Text>
              </Text>
              {delta !== null ? (
                <View
                  accessible
                  accessibilityLabel={progressTemplate(
                    delta > 0 ? "improved" : delta < 0 ? "decreased" : "unchanged",
                    { count: Math.abs(delta) },
                    locale,
                  )}
                  style={styles.delta}
                >
                  <DeltaIcon color={deltaColor} size={19} aria-hidden={true} />
                  <Text style={[s.small, { color: deltaColor }]}>
                    {delta > 0 ? "+" : ""}
                    {delta} pts
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={{ gap: 4 }}>
              <Text style={s.h3}>{protocol.title}</Text>
              <Text style={s.small}>{protocol.proxy}</Text>
            </View>
            {skill.history.length ? (
              <View>
                <View style={[s.row, { gap: 12, paddingBottom: 8 }]}>
                  <Text style={[s.small, { flex: 1 }]}>{protocol.count}</Text>
                  <Text style={s.small}>{text("Test score")}</Text>
                </View>
                {skill.history
                  .slice(-5)
                  .reverse()
                  .map((result, index) => (
                    <View
                      key={`${result.id}:${index}`}
                      style={[styles.result, { borderColor: C.line }]}
                    >
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={s.h3}>{rawValue(result.value)}</Text>
                        <Text style={s.small}>{date(result.date)}</Text>
                      </View>
                      <Text style={[s.h3, { color: index === 0 ? C.green : C.ink }]}>
                        {result.score}/100
                      </Text>
                    </View>
                  ))}
              </View>
            ) : (
              <Text style={s.body}>
                {text("Take this test to set your starting point.")}
              </Text>
            )}
          </ScrollView>
          <Button
            label={skill.latest ? text("Retest") : text("Take test")}
            kind="lime"
            onPress={() => {
              onClose();
              onAssess(skill.id);
            }}
          />
        </Animated.View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  shade: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "85%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  content: { gap: 16, paddingBottom: 12 },
  score: { fontFamily: "Archivo_700Bold", fontSize: 34, lineHeight: 44 },
  delta: { flexDirection: "row", alignItems: "center", gap: 4 },
  result: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
