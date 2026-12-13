import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { ArrowRight } from "lucide-react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useLocale } from "../i18n/LocaleProvider";
import { leagueTierName } from "../i18n/social";
import type { LeagueTier } from "../social/leagueEmblems";
import { getPalette } from "../theme/palette";
import { systemFontFamily } from "../theme/typography";
import { LeagueEmblem } from "./LeagueEmblem";

const C = getPalette("dark");
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

/** Presentation only. The caller owns promotion eligibility and acknowledgment. */
export function RankUnlock({
  tier,
  onContinue,
}: {
  tier: LeagueTier;
  onContinue: () => void;
}) {
  const { locale } = useLocale();
  const [shown, setShown] = useState(false);
  const finished = useRef(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onContinue();
  };
  return (
    <Modal
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={finish}
      onShow={() => {
        setShown(true);
        AccessibilityInfo.announceForAccessibility(
          `${locale === "es" ? "Liga desbloqueada" : "League unlocked"}. ${leagueTierName(tier, locale)}.`,
        );
      }}
    >
      <SafeAreaProvider>
        <RankUnlockContent tier={tier} shown={shown} onContinue={finish} />
      </SafeAreaProvider>
    </Modal>
  );
}

function RankUnlockContent({
  tier,
  shown,
  onContinue,
}: {
  tier: LeagueTier;
  shown: boolean;
  onContinue: () => void;
}) {
  const { locale } = useLocale();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const landing = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const name = leagueTierName(tier, locale);
  const title = locale === "es" ? "¡Nueva liga!" : "League unlocked";
  const continueLabel = locale === "es" ? "Continuar" : "Continue";
  const compact = height < 680 || fontScale > 1.35;
  const size = Math.min(compact ? 220 : 292, Math.max(144, width - 80));

  useEffect(() => {
    if (!shown) return;
    const native = Platform.OS !== "web";
    landing.setValue(reducedMotion ? 1 : 0);
    reveal.setValue(reducedMotion ? 1 : 0);
    pulse.setValue(reducedMotion ? 1 : 0);
    // The emblem lands once; a single expanding ring marks the new tier.
    // Every animated property stays on transform/opacity, with no layout work.
    const animation = Animated.parallel([
      Animated.spring(landing, {
        toValue: 1,
        stiffness: 150,
        damping: 15,
        mass: 1,
        useNativeDriver: native,
        isInteraction: false,
      }),
      Animated.timing(reveal, {
        toValue: 1,
        duration: reducedMotion ? 0 : 300,
        easing: easeOut,
        useNativeDriver: native,
        isInteraction: false,
      }),
      Animated.timing(pulse, {
        toValue: 1,
        duration: reducedMotion ? 0 : 850,
        delay: reducedMotion ? 0 : 160,
        easing: easeOut,
        useNativeDriver: native,
        isInteraction: false,
      }),
    ]);
    const settle = () => {
      animation.stop();
      landing.setValue(1);
      reveal.setValue(1);
      pulse.setValue(1);
    };
    if (reducedMotion || AppState.currentState !== "active") settle();
    else animation.start();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") settle();
    });
    return () => {
      subscription.remove();
      animation.stop();
    };
  }, [shown, reducedMotion, landing, reveal, pulse, tier]);

  return (
    <View
      accessibilityViewIsModal
      onAccessibilityEscape={onContinue}
      style={[
        styles.screen,
        {
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 20),
          paddingLeft: Math.max(insets.left, 24),
          paddingRight: Math.max(insets.right, 24),
        },
      ]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.center, compact && styles.centerCompact]}
      >
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.artwork, { width: size, height: size }]}
        >
          {!reducedMotion ? (
            <Animated.View
              testID="rank-unlock-pulse"
              style={[
                styles.pulse,
                {
                  opacity: pulse.interpolate({
                    inputRange: [0, 0.12, 1],
                    outputRange: [0, 0.4, 0],
                  }),
                  transform: [
                    {
                      scale: pulse.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.6, 1.3],
                      }),
                    },
                  ],
                },
              ]}
            />
          ) : null}
          <Animated.View
            testID="rank-unlock-emblem"
            style={{
              opacity: reveal,
              transform: [
                {
                  scale: reducedMotion
                    ? 1
                    : landing.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.65, 1],
                      }),
                },
                {
                  rotate: reducedMotion
                    ? "0deg"
                    : landing.interpolate({
                        inputRange: [0, 1],
                        outputRange: ["-6deg", "0deg"],
                      }),
                },
              ],
            }}
          >
            <LeagueEmblem tier={tier} size={size} />
          </Animated.View>
        </View>
        <Text style={[styles.rank, compact && styles.rankCompact]}>{name}</Text>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={onContinue}
        style={({ pressed }) => [styles.continue, { opacity: pressed ? 0.75 : 1 }]}
      >
        <Text style={styles.continueText}>{continueLabel}</Text>
        <ArrowRight size={20} color={C.onLime} aria-hidden />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1 },
  center: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
  centerCompact: { paddingVertical: 24 },
  title: {
    alignSelf: "stretch",
    minWidth: 0,
    maxWidth: "100%",
    fontFamily: systemFontFamily,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "700",
    letterSpacing: -0.6,
    color: C.ink,
    textAlign: "center",
  },
  artwork: { alignItems: "center", justifyContent: "center", marginVertical: 36 },
  pulse: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1,
    borderColor: C.lime,
    borderRadius: 1000,
  },
  rank: {
    alignSelf: "stretch",
    minWidth: 0,
    maxWidth: "100%",
    fontFamily: systemFontFamily,
    fontSize: 44,
    lineHeight: 54,
    fontWeight: "700",
    letterSpacing: -1,
    color: C.ink,
    textAlign: "center",
  },
  rankCompact: { fontSize: 36, lineHeight: 44 },
  continue: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 24,
    paddingVertical: 14,
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: C.lime,
  },
  continueText: {
    fontFamily: systemFontFamily,
    flexShrink: 1,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "600",
    color: C.onLime,
  },
});
