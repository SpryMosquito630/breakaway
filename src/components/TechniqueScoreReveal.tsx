import { useEffect, useRef, useState } from "react";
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
  useWindowDimensions,
} from "react-native";
import { ArrowRight } from "lucide-react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  TECHNIQUE_REVEAL_DURATION_MS,
  TECHNIQUE_REVEAL_TIMING,
} from "../domain/techniqueScoreReveal";
import { useLocale } from "../i18n/LocaleProvider";
import { techniqueScoreRevealCopy } from "../i18n/techniqueScoreReveal";
import { getPalette } from "../theme/palette";
import { systemFontFamily } from "../theme/typography";

const C = getPalette("dark");
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const FOREST = "#07110B";
const PANEL =
  "M 148 33 Q 151 29 158 30 L 245 47 Q 253 49 257 57 L 291 143 Q 294 152 290 159 L 263 199 Q 260 203 260 210 L 252 256 Q 250 265 241 268 L 180 286 Q 171 288 165 282 L 138 247 Q 134 242 128 240 L 69 212 Q 61 209 59 200 L 43 145 Q 41 137 46 129 L 62 98 Q 66 92 74 90 L 119 80 Q 125 79 129 73 Z";
const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
const buildEase = Easing.bezier(0.42, 0, 0.58, 1);
const SPARKS = [
  { x: -0.48, y: -0.2, dx: -24, dy: -16, size: 3, rotate: "-35deg" },
  { x: -0.51, y: 0.02, dx: -28, dy: 3, size: 2, rotate: "-75deg" },
  { x: -0.45, y: 0.22, dx: -20, dy: 18, size: 3, rotate: "-125deg" },
  { x: 0.46, y: -0.24, dx: 20, dy: -18, size: 2, rotate: "35deg" },
  { x: 0.51, y: -0.02, dx: 28, dy: -3, size: 3, rotate: "75deg" },
  { x: 0.47, y: 0.2, dx: 24, dy: 16, size: 2, rotate: "125deg" },
] as const;

/** Mount only for a newly accepted analysis, never from a saved report's state. */
export function TechniqueScoreReveal({
  score,
  onComplete,
  reducedMotion,
}: {
  score: number;
  onComplete: () => void;
  reducedMotion: boolean;
}) {
  const { locale } = useLocale();
  const copy = techniqueScoreRevealCopy(locale);
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const compact = height < 620 || fontScale > 1.35;
  const diameter = Math.min(compact ? 240 : 348, Math.max(176, width - 56));
  const circumference = 2 * Math.PI * 145;
  const finalOffset = circumference * (1 - score / 100);
  const enter = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const landing = useRef(new Animated.Value(0)).current;
  const accents = useRef(new Animated.Value(0)).current;
  const [displayedScore, setDisplayedScore] = useState(reducedMotion ? score : 0);
  const lastDisplayedScore = useRef(reducedMotion ? score : 0);
  const arcOffset = reducedMotion
    ? finalOffset
    : ring.interpolate({
        inputRange: [0, 1],
        outputRange: [circumference, finalOffset],
        extrapolate: "clamp",
      });
  const sweepOffset = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, finalOffset],
    extrapolate: "clamp",
  });
  const exit = useRef(new Animated.Value(1)).current;
  const complete = useRef(onComplete);
  complete.current = onComplete;
  const finished = useRef(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    complete.current();
  };

  // A fixed deadline does not depend on animation callbacks or rerender frequency.
  useEffect(() => {
    finished.current = false;
    const timer = setTimeout(finish, TECHNIQUE_REVEAL_DURATION_MS);
    return () => {
      clearTimeout(timer);
      finished.current = true;
    };
  }, []);

  useEffect(() => {
    const timing = (
      value: Animated.Value,
      toValue: number,
      duration: number,
      delay = 0,
    ) =>
      Animated.timing(value, {
        toValue,
        duration,
        delay,
        easing: value === ring || value === sweep ? buildEase : easeOut,
        // SVG stroke geometry needs the JS driver; all other animation stays on transform/opacity.
        useNativeDriver: value !== ring && value !== sweep && Platform.OS !== "web",
      });
    // The final value stays legible from the start for assistive technology.
    // Reduced motion shows the final arc immediately and removes the energy accents.
    enter.setValue(reducedMotion ? 1 : 0);
    ring.setValue(reducedMotion ? 1 : 0);
    sweep.setValue(0);
    landing.setValue(reducedMotion ? 1 : 0);
    accents.setValue(0);
    exit.setValue(1);
    lastDisplayedScore.current = reducedMotion ? score : 0;
    setDisplayedScore(lastDisplayedScore.current);
    let active = true;
    // Both number and arc read the same eased progress; only integer changes rerender.
    const listener = reducedMotion
      ? null
      : ring.addListener(({ value }) => {
          if (!active || finished.current || !Number.isFinite(value)) return;
          const next = Math.round(score * Math.min(1, Math.max(0, value)));
          if (next <= lastDisplayedScore.current) return;
          lastDisplayedScore.current = next;
          setDisplayedScore(next);
        });
    const animation = Animated.parallel([
      timing(enter, 1, TECHNIQUE_REVEAL_TIMING.headingDurationMs),
      ...(!reducedMotion
        ? [
            timing(
              ring,
              1,
              TECHNIQUE_REVEAL_TIMING.ringDurationMs,
              TECHNIQUE_REVEAL_TIMING.ringDelayMs,
            ),
            ...(score > 0
              ? [
                  timing(
                    sweep,
                    1,
                    TECHNIQUE_REVEAL_TIMING.sweepDurationMs,
                    TECHNIQUE_REVEAL_TIMING.sweepDelayMs,
                  ),
                ]
              : []),
          ]
        : []),
      timing(
        landing,
        1,
        reducedMotion ? 160 : TECHNIQUE_REVEAL_TIMING.scoreDurationMs,
        reducedMotion ? 0 : TECHNIQUE_REVEAL_TIMING.scoreDelayMs,
      ),
      ...(!reducedMotion
        ? [
            timing(
              accents,
              1,
              TECHNIQUE_REVEAL_TIMING.accentsDurationMs,
              TECHNIQUE_REVEAL_TIMING.accentsDelayMs,
            ),
          ]
        : []),
      timing(
        exit,
        0,
        TECHNIQUE_REVEAL_TIMING.exitDurationMs,
        TECHNIQUE_REVEAL_DURATION_MS - TECHNIQUE_REVEAL_TIMING.exitDurationMs,
      ),
    ]);
    animation.start();
    return () => {
      active = false;
      if (listener !== null) ring.removeListener(listener);
      animation.stop();
    };
  }, [score, reducedMotion, enter, ring, sweep, landing, accents, exit]);

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={finish}
      onShow={() => AccessibilityInfo.announceForAccessibility(copy.score(score))}
    >
      <Animated.View
        accessibilityViewIsModal
        onAccessibilityEscape={finish}
        style={[
          styles.screen,
          {
            opacity: exit,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 20),
            paddingLeft: Math.max(insets.left, 24),
            paddingRight: Math.max(insets.right, 24),
          },
        ]}
      >
        <View
          testID="technique-score-effects"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.effects}
        >
          <Animated.View
            testID="technique-score-ambient"
            style={{
              position: "absolute",
              top: height * 0.47 - diameter * 0.75,
              left: width / 2 - diameter * 0.75,
              width: diameter * 1.5,
              height: diameter * 1.5,
              opacity: reducedMotion
                ? 0.45
                : ring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.15, 0.65],
                    extrapolate: "clamp",
                  }),
              transform: [
                {
                  scale: reducedMotion
                    ? 1
                    : ring.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.88, 1],
                        extrapolate: "clamp",
                      }),
                },
              ],
            }}
          >
            <Animated.View
              testID="technique-score-ambient-pulse"
              style={{
                opacity: reducedMotion
                  ? 1
                  : sweep.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0.75, 1, 0.8],
                      extrapolate: "clamp",
                    }),
                transform: [
                  {
                    scale: reducedMotion
                      ? 1
                      : sweep.interpolate({
                          inputRange: [0, 0.5, 1],
                          outputRange: [1, 1.06, 1],
                          extrapolate: "clamp",
                        }),
                  },
                ],
              }}
            >
              <Svg width={diameter * 1.5} height={diameter * 1.5} viewBox="0 0 320 320">
                <Defs>
                  <RadialGradient id="technique-ambient" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={C.lime} stopOpacity="0.28" />
                    <Stop offset="0.5" stopColor={C.lime} stopOpacity="0.2" />
                    <Stop offset="1" stopColor={C.lime} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Circle cx="160" cy="160" r="160" fill="url(#technique-ambient)" />
              </Svg>
            </Animated.View>
          </Animated.View>
          {!reducedMotion
            ? SPARKS.map((spark, index) => (
                <Animated.View
                  key={index}
                  testID={`technique-score-spark-${index}`}
                  style={{
                    position: "absolute",
                    left: width / 2,
                    top: height * 0.47,
                    width: spark.size,
                    height: spark.size * 2.2,
                    borderRadius: spark.size,
                    backgroundColor: C.lime,
                    opacity: accents.interpolate({
                      inputRange: [0, 0.15, 0.6, 1],
                      outputRange: [0, 0.8, 0.65, 0],
                      extrapolate: "clamp",
                    }),
                    transform: [
                      {
                        translateX: accents.interpolate({
                          inputRange: [0, 1],
                          outputRange: [
                            diameter * spark.x,
                            diameter * spark.x + spark.dx,
                          ],
                          extrapolate: "clamp",
                        }),
                      },
                      {
                        translateY: accents.interpolate({
                          inputRange: [0, 1],
                          outputRange: [
                            diameter * spark.y,
                            diameter * spark.y + spark.dy,
                          ],
                          extrapolate: "clamp",
                        }),
                      },
                      {
                        scale: accents.interpolate({
                          inputRange: [0, 0.4, 1],
                          outputRange: [0.5, 1, 0.4],
                          extrapolate: "clamp",
                        }),
                      },
                      { rotate: spark.rotate },
                    ],
                  }}
                />
              ))
            : null}
        </View>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.center, compact && styles.centerCompact]}
        >
          <Animated.View
            style={[styles.heading, compact && styles.headingCompact, { opacity: enter }]}
          >
            <Text accessibilityRole="header" style={styles.title}>
              {copy.title}
            </Text>
          </Animated.View>
          <View
            accessible
            accessibilityLabel={copy.score(score)}
            style={{ width: diameter, height: diameter }}
          >
            <View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={StyleSheet.absoluteFill}
            >
              <Svg width={diameter} height={diameter} viewBox="0 0 320 320">
                <Defs>
                  <RadialGradient id="technique-medallion" cx="47%" cy="24%" r="78%">
                    <Stop offset="0" stopColor="#243027" />
                    <Stop offset="0.46" stopColor="#111D14" />
                    <Stop offset="0.85" stopColor={FOREST} />
                    <Stop offset="1" stopColor="#152515" />
                  </RadialGradient>
                  <LinearGradient id="technique-rim" x1="0" y1="0" x2="0.6" y2="1">
                    <Stop offset="0" stopColor="#586054" />
                    <Stop offset="0.35" stopColor="#243326" />
                    <Stop offset="1" stopColor="#263B1B" />
                  </LinearGradient>
                  <LinearGradient id="technique-panel" x1="0" y1="0" x2="0.7" y2="1">
                    <Stop offset="0" stopColor="#5F6E58" stopOpacity="0.6" />
                    <Stop offset="0.45" stopColor="#101B12" />
                    <Stop offset="1" stopColor={C.lime} stopOpacity="0.3" />
                  </LinearGradient>
                </Defs>
                <Circle cx="160" cy="160" r="145" fill="url(#technique-medallion)" />
                <Path
                  d={PANEL}
                  fill="none"
                  stroke="#020A05"
                  strokeWidth="4"
                  opacity="0.8"
                />
                <Path
                  d={PANEL}
                  fill="none"
                  stroke="url(#technique-panel)"
                  strokeWidth="1"
                />
                <Circle
                  cx="160"
                  cy="160"
                  r="145"
                  fill="none"
                  stroke="url(#technique-rim)"
                  strokeWidth="11"
                />
                <Circle
                  cx="160"
                  cy="160"
                  r="150.5"
                  fill="none"
                  stroke="#687161"
                  strokeWidth="0.65"
                  opacity="0.5"
                />
                {score > 0
                  ? [
                      {
                        id: "glow-wide",
                        width: 30,
                        opacity: reducedMotion ? 0.025 : 0.01,
                      },
                      {
                        id: "glow-near",
                        width: 19,
                        opacity: reducedMotion ? 0.065 : 0.03,
                      },
                      { id: "progress", width: 11, opacity: reducedMotion ? 1 : 0.45 },
                    ].map((stroke) => (
                      <AnimatedCircle
                        key={stroke.id}
                        testID={`technique-score-${stroke.id}`}
                        cx="160"
                        cy="160"
                        r="145"
                        fill="none"
                        stroke={C.lime}
                        strokeWidth={stroke.width}
                        strokeLinecap="round"
                        strokeDasharray={`${circumference} ${circumference}`}
                        strokeDashoffset={arcOffset}
                        opacity={stroke.opacity}
                        transform="rotate(-90 160 160)"
                      />
                    ))
                  : null}
                {score > 0 && !reducedMotion
                  ? [
                      { id: "sweep-glow", width: 29, opacity: 0.08 },
                      { id: "sweep-near", width: 17, opacity: 0.35 },
                      { id: "sweep", width: 11, opacity: 1 },
                      { id: "sweep-core", width: 3, opacity: 0.95 },
                    ].map((stroke) => (
                      <AnimatedCircle
                        key={stroke.id}
                        testID={`technique-score-${stroke.id}`}
                        cx="160"
                        cy="160"
                        r="145"
                        fill="none"
                        stroke={stroke.id === "sweep-core" ? "#F4FFD9" : C.lime}
                        strokeWidth={stroke.width}
                        strokeLinecap="round"
                        strokeDasharray={`${circumference} ${circumference}`}
                        strokeDashoffset={sweepOffset}
                        opacity={sweep.interpolate({
                          inputRange: [0, 0.001, 1],
                          outputRange: [0, stroke.opacity, stroke.opacity],
                          extrapolate: "clamp",
                        })}
                        transform="rotate(-90 160 160)"
                      />
                    ))
                  : null}
              </Svg>
              {!reducedMotion ? (
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      opacity: accents.interpolate({
                        inputRange: [0, 0.5, 1],
                        outputRange: [0, 0.7, 0.35],
                      }),
                      transform: [
                        {
                          rotate: accents.interpolate({
                            inputRange: [0, 1],
                            outputRange: ["-7deg", "0deg"],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Svg width={diameter} height={diameter} viewBox="0 0 320 320">
                    <Path
                      d="M 245 7 Q 278 21 297 48 Q 277 25 245 7 Z"
                      fill={C.lime}
                      opacity="0.75"
                    />
                    <Path
                      d="M 12 258 Q 27 289 61 308 Q 29 285 12 258 Z"
                      fill={C.lime}
                      opacity="0.65"
                    />
                  </Svg>
                </Animated.View>
              ) : null}
            </View>
            <Animated.View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.reading,
                {
                  opacity: landing,
                  transform: [
                    {
                      scale: reducedMotion
                        ? 1
                        : landing.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.92, 1],
                          }),
                    },
                  ],
                },
              ]}
            >
              <Text
                testID="technique-score-number"
                allowFontScaling={false}
                style={[
                  styles.score,
                  {
                    fontSize: diameter * 0.45,
                    lineHeight: diameter * 0.49,
                    letterSpacing: -diameter * 0.025,
                  },
                ]}
              >
                {reducedMotion ? score : displayedScore}
              </Text>
              <Text
                allowFontScaling={false}
                style={[
                  styles.unit,
                  { fontSize: diameter * 0.087, lineHeight: diameter * 0.11 },
                ]}
              >
                /100
              </Text>
            </Animated.View>
          </View>
          <Animated.View
            style={[
              styles.estimateWrap,
              compact && styles.estimateCompact,
              { opacity: landing },
            ]}
          >
            <Text style={styles.estimate}>{copy.estimate}</Text>
          </Animated.View>
        </ScrollView>
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.continue}
            onPress={finish}
            style={({ pressed }) => [styles.continue, { opacity: pressed ? 0.75 : 1 }]}
          >
            <Text style={styles.continueText}>{copy.continue}</Text>
            <ArrowRight size={18} color={C.ink} aria-hidden />
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: FOREST, alignItems: "center" },
  effects: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  scroll: { flex: 1, alignSelf: "stretch" },
  center: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 36,
    paddingBottom: 32,
  },
  centerCompact: { paddingTop: 16, paddingBottom: 20 },
  heading: { alignItems: "center", alignSelf: "stretch", marginBottom: 58 },
  headingCompact: { marginBottom: 28 },
  title: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.6,
    color: C.ink,
    textAlign: "center",
  },
  reading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 3,
  },
  score: {
    fontFamily: systemFontFamily,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    color: C.ink,
  },
  unit: {
    fontFamily: systemFontFamily,
    fontWeight: "500",
    alignSelf: "center",
    marginTop: 0,
    marginLeft: 72,
    color: C.muted,
  },
  estimateWrap: { marginTop: 30 },
  estimateCompact: { marginTop: 20 },
  estimate: {
    fontFamily: systemFontFamily,
    fontWeight: "500",
    fontSize: 16,
    lineHeight: 24,
    color: C.muted,
  },
  footer: {
    alignItems: "center",
    alignSelf: "stretch",
    paddingTop: 12,
    paddingBottom: 24,
  },
  continue: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    minHeight: 56,
    width: "100%",
    maxWidth: "100%",
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.lineStrong,
  },
  continueText: {
    flexShrink: 1,
    minWidth: 0,
    fontFamily: systemFontFamily,
    fontWeight: "600",
    fontSize: 18,
    lineHeight: 26,
    color: C.ink,
  },
});
