import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Platform,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { CircleCheck, Clock3, Zap } from "lucide-react-native";
import { Button, Page, useTheme } from "./ui";
import { useLocale } from "../i18n/LocaleProvider";
import { time, type History } from "../domain/model";
import { successfulPractice } from "../domain/practiceCompletion";
import { observeReducedMotionPreference } from "../domain/reducedMotionPreference";

const END = 2600;
const PIECES = Array.from({ length: 32 }, (_, index) => ({
  side: index % 2 ? 1 : -1,
  spread: 0.16 + ((index * 7) % 13) / 45,
  lift: 58 + ((index * 17) % 65),
  delay: 150 + (index % 8) * 28,
  size: 5 + (index % 4) * 2,
}));

/** Sereno's finite confetti/stat-stage treatment, with actual soccer practice results.
 * Presentation only: no storage, XP awards, timer feedback, or animation-gated actions. */
export function PracticeCompletion({
  session,
  xp,
  saved,
  saveError,
  preview,
  animate,
  onRetry,
  onContinue,
  children,
}: {
  session: History;
  xp: number | null;
  saved: boolean;
  saveError: boolean;
  preview: boolean;
  animate: boolean;
  onRetry: () => void;
  onContinue: () => void;
  children?: ReactNode;
}) {
  const { C, s, isDark } = useTheme();
  const { locale } = useLocale();
  const { width, fontScale, height } = useWindowDimensions();
  const focused = useIsFocused();
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  useEffect(
    () => observeReducedMotionPreference(AccessibilityInfo, setReducedMotion),
    [],
  );
  const clock = useRef(new Animated.Value(0)).current;
  const settled = useRef(false);
  const continued = useRef(false);
  const celebrate = animate && saved && !saveError && successfulPractice(session);
  const still = !celebrate || reducedMotion !== false || settled.current;
  useEffect(() => {
    if (!celebrate || reducedMotion === null) return;
    const animation = Animated.timing(clock, {
      toValue: END,
      duration: END,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    const settle = () => {
      animation.stop();
      settled.current = true;
      clock.setValue(END);
    };
    if (
      reducedMotion ||
      !focused ||
      AppState.currentState !== "active" ||
      settled.current
    )
      settle();
    else
      animation.start(({ finished }) => {
        if (finished) settled.current = true;
      });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") settle();
    });
    return () => {
      subscription.remove();
      animation.stop();
    };
  }, [celebrate, reducedMotion, focused, clock]);
  const tween = <T extends number | string>(inputRange: number[], outputRange: T[]) =>
    clock.interpolate<T>({ inputRange, outputRange, extrapolate: "clamp" });
  const [stageWidth, setStageWidth] = useState(0);
  const stacked = fontScale > 1.35 || width < 300 || (width < 360 && fontScale > 1.1);
  const colors = isDark
    ? ["#F4D178", C.lime, "#78D6CF"]
    : ["#805800", C.green, "#226C69"];
  const labels =
    locale === "es"
      ? [preview ? "XP de prueba" : "XP de práctica", "Ejercicios", "Tiempo"]
      : [preview ? "Preview XP" : "Practice XP", "Drills", "Time"];
  const values = [
    xp === null ? "—" : String(xp),
    `${session.done}/${session.total}`,
    time(session.seconds),
  ];
  const icons = [Zap, CircleCheck, Clock3];
  return (
    <Page
      contentStyle={{ flexGrow: 1, justifyContent: "center", gap: 20, paddingTop: 16 }}
      footer={
        <View style={{ gap: 8 }}>
          {saveError ? (
            <Button
              label={locale === "es" ? "Reintentar guardado" : "Retry saving"}
              kind="secondary"
              onPress={onRetry}
            />
          ) : null}
          <Button
            size="large"
            kind="lime"
            label={locale === "es" ? "Continuar" : "Continue"}
            disabled={!saved || saveError}
            onPress={() => {
              if (continued.current) return;
              continued.current = true;
              onContinue();
            }}
          />
        </View>
      }
    >
      <Text accessibilityRole="header" style={[s.h1, { textAlign: "center" }]}>
        {saveError
          ? locale === "es"
            ? "No se pudo guardar"
            : "Practice not saved yet"
          : successfulPractice(session)
            ? locale === "es"
              ? "¡Sesión completada!"
              : "Session complete!"
            : locale === "es"
              ? "Entrenamiento finalizado"
              : "Practice finished"}
      </Text>
      <View
        style={{
          width: "100%",
          minHeight: stacked ? 370 : height < 740 ? 240 : 280,
          alignItems: "center",
          justifyContent: "center",
        }}
        onLayout={({ nativeEvent }) => setStageWidth(nativeEvent.layout.width)}
      >
        {!still && stageWidth > 0 ? (
          <View
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              overflow: "hidden",
            }}
          >
            {PIECES.map((piece, index) => (
              <Animated.View
                key={index}
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  width: piece.size,
                  height: piece.size * 0.55,
                  borderRadius: index % 3 === 0 ? piece.size : 1.5,
                  backgroundColor: colors[index % 3],
                  opacity: tween(
                    [piece.delay, piece.delay + 90, 2100, END],
                    [0, 1, 1, 0],
                  ),
                  transform: [
                    {
                      translateX: tween(
                        [piece.delay, piece.delay + 700, END],
                        [
                          0,
                          piece.side * stageWidth * piece.spread * 0.78,
                          piece.side * stageWidth * piece.spread,
                        ],
                      ),
                    },
                    {
                      translateY: tween(
                        [piece.delay, piece.delay + 650, piece.delay + 1100, END],
                        [0, -piece.lift, -piece.lift + 18, 145],
                      ),
                    },
                    {
                      rotate: tween(
                        [piece.delay, END],
                        [`${index * 31}deg`, `${index * 31 + piece.side * 280}deg`],
                      ),
                    },
                  ],
                }}
              />
            ))}
          </View>
        ) : null}
        <View
          style={{
            width: "100%",
            maxWidth: 460,
            flexDirection: stacked ? "column" : "row",
            gap: width < 360 ? 10 : 16,
          }}
        >
          {values.map((value, index) => {
            const Icon = icons[index];
            const start = 300 + index * 400;
            return (
              <Animated.View
                key={index}
                accessible
                accessibilityLabel={`${labels[index]}: ${value}`}
                style={{
                  flex: stacked ? undefined : 1,
                  minWidth: 0,
                  minHeight: 96,
                  borderWidth: 2,
                  borderColor: colors[index],
                  borderRadius: 16,
                  overflow: "hidden",
                  backgroundColor: C.bg,
                  transform: still
                    ? []
                    : [
                        { translateY: tween([start, start + 450], [8, 0]) },
                        { scale: tween([start, start + 450], [0.96, 1]) },
                      ],
                }}
              >
                <View
                  style={{
                    minHeight: 26,
                    paddingHorizontal: 3,
                    paddingVertical: 3,
                    backgroundColor: colors[index],
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={[
                      s.small,
                      {
                        color: isDark ? C.bg : C.white,
                        fontWeight: "700",
                        textAlign: "center",
                        fontSize: 11,
                        lineHeight: 16,
                      },
                    ]}
                  >
                    {labels[index]}
                  </Text>
                </View>
                <View
                  style={{
                    flex: 1,
                    minHeight: 64,
                    flexDirection: "row",
                    gap: 5,
                    justifyContent: "center",
                    alignItems: "center",
                    paddingHorizontal: 4,
                    paddingVertical: 10,
                  }}
                >
                  <Icon size={width < 360 ? 18 : 22} color={colors[index]} />
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                    style={{
                      color: colors[index],
                      fontWeight: "700",
                      fontSize: width < 360 ? 18 : 22,
                      lineHeight: 30,
                      fontVariant: ["tabular-nums"],
                      flexShrink: 1,
                    }}
                  >
                    {value}
                  </Text>
                </View>
              </Animated.View>
            );
          })}
        </View>
      </View>
      <Text accessibilityLiveRegion="polite" style={[s.small, { textAlign: "center" }]}>
        {preview
          ? locale === "es"
            ? "Solo una vista previa. No se guarda ni otorga XP."
            : "Preview only. Nothing saved and no XP awarded."
          : saveError
            ? locale === "es"
              ? "La sesión sigue aquí. Reintenta guardarla antes de salir."
              : "Your session is still here. Retry saving before you leave."
            : !saved
              ? locale === "es"
                ? "Guardando entrenamiento…"
                : "Saving practice…"
              : locale === "es"
                ? "Entrenamiento guardado."
                : "Practice saved."}
      </Text>
      {children}
    </Page>
  );
}
