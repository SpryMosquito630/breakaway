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
import { Button, Page, useTheme } from "./ui";
import { useLocale } from "../i18n/LocaleProvider";
import { type History } from "../domain/model";
import { COMPLETION_TIMING } from "../domain/completionMotion";
import { CompletionConfetti } from "./completion/CompletionConfetti";
import {
  completionStatLayout,
  PracticeCompletionStat,
} from "./completion/PracticeCompletionStat";
import { successfulPractice } from "../domain/practiceCompletion";
import { observeReducedMotionPreference } from "../domain/reducedMotionPreference";
import { FoxMascot } from "./FoxMascot";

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
  const { width, fontScale } = useWindowDimensions();
  const focused = useIsFocused();
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  useEffect(
    () => observeReducedMotionPreference(AccessibilityInfo, setReducedMotion),
    [],
  );
  const clock = useRef(new Animated.Value(0)).current;
  const settled = useRef(false);
  const continued = useRef(false);
  const began = useRef<number | null>(null);
  const celebrate = animate && saved && !saveError && successfulPractice(session);
  const still = !celebrate || reducedMotion !== false || settled.current;
  useEffect(() => {
    if (!celebrate || reducedMotion === null) return;
    // A replacement screen can mount before navigation gives it focus. Reserve
    // the timeline for that first visible frame; a later blur still settles it.
    if (!focused && began.current === null && !reducedMotion) return;
    if (began.current === null) began.current = Date.now();
    const animation = Animated.timing(clock, {
      toValue: COMPLETION_TIMING.end,
      duration: Math.max(0, COMPLETION_TIMING.end - (Date.now() - began.current)),
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    const settle = () => {
      animation.stop();
      settled.current = true;
      clock.setValue(COMPLETION_TIMING.end);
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
  const layout = completionStatLayout(width, fontScale);
  const colors = isDark
    ? ["#F4D178", C.lime, "#78D6CF"]
    : ["#805800", C.green, "#226C69"];
  const labels =
    locale === "es"
      ? [preview ? "XP de prueba" : "XP de práctica", "Ejercicios", "Tiempo"]
      : [preview ? "Preview XP" : "Practice XP", "Drills", "Time"];
  const palettes = colors.map((color) => ({
    surface: C.bg,
    border: color,
    cap: color,
    capInk: isDark ? C.bg : C.white,
    icon: color,
    ink: color,
    halo: color,
    tone: isDark ? C.ink : C.soft,
  }));
  const stats = [
    { value: xp, icon: "flash" as const },
    { value: session.done, suffix: `/${session.total}`, icon: "locate" as const },
    { value: session.seconds, format: "time" as const, icon: "time" as const },
  ];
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
          width: layout.availableWidth,
          maxWidth: 460,
          alignSelf: "center",
          minHeight: 344,
          paddingBottom: 24,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CompletionConfetti clock={clock} still={still} colors={[...colors, C.green]} />
        <FoxMascot
          size={Math.min(220, layout.availableWidth)}
          clock={clock}
          still={still}
        />
        <View
          style={{
            width: layout.availableWidth,
            maxWidth: 460,
            flexDirection: layout.stacked ? "column" : "row",
            gap: layout.gap,
            marginTop: 8,
          }}
        >
          {stats.map((stat, index) => (
            <PracticeCompletionStat
              key={stat.icon}
              {...stat}
              label={labels[index]}
              clock={clock}
              index={index}
              still={still}
              palette={palettes[index]}
              layout={layout}
            />
          ))}
        </View>
      </View>
      {preview || saveError || !saved ? (
        <Text accessibilityLiveRegion="polite" style={[s.small, { textAlign: "center" }]}>
          {preview
            ? locale === "es"
              ? "Solo una vista previa. No se guarda ni otorga XP."
              : "Preview only. Nothing saved and no XP awarded."
            : saveError
              ? locale === "es"
                ? "La sesión sigue aquí. Reintenta guardarla antes de salir."
                : "Your session is still here. Retry saving before you leave."
              : locale === "es"
                ? "Guardando entrenamiento…"
                : "Saving practice…"}
        </Text>
      ) : null}
      {children}
    </Page>
  );
}
