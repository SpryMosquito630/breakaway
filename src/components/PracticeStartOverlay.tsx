import { useEffect, useRef, type ComponentRef, type RefObject } from "react";
import { Modal, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import type { PracticeStartCountdownState } from "../domain/practiceStartCountdown";
import { useLocale } from "../i18n/LocaleProvider";
import { practiceFlowCopy } from "../i18n/practiceFlow";
import { useTheme } from "./ui";

export function PracticeStartOverlay({
  countdown,
  blurTarget,
  onCancel,
  onBack,
  onPresented,
}: {
  countdown: PracticeStartCountdownState;
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
  reducedMotion: boolean;
  onCancel: (token?: number) => void;
  onBack: () => void;
  onPresented: (state: PracticeStartCountdownState) => void;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const flow = practiceFlowCopy(locale);
  const { width } = useWindowDimensions();
  const latest = useRef({ countdown, onPresented });
  latest.current = { countdown, onPresented };
  const mounted = useRef(true);
  const shownToken = useRef<number | null>(null);
  const layout = useRef("");
  const acknowledged = useRef("");
  const frame = useRef<number | null>(null);
  const stamp = `${countdown.token}:${countdown.digit}`;
  const cancelFrame = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };
  const present = () => {
    const state = latest.current.countdown;
    const currentStamp = `${state.token}:${state.digit}`;
    if (
      !mounted.current ||
      shownToken.current !== state.token ||
      layout.current !== currentStamp ||
      acknowledged.current === currentStamp ||
      frame.current !== null
    )
      return;
    // A keyed native Text has committed its glyph layout and the Modal is shown.
    // A render frame, rather than a guessed millisecond delay, acknowledges it.
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const live = latest.current.countdown;
      if (
        !mounted.current ||
        live.token !== state.token ||
        live.digit !== state.digit ||
        shownToken.current !== state.token ||
        layout.current !== currentStamp
      )
        return;
      acknowledged.current = currentStamp;
      latest.current.onPresented(state);
    });
  };
  useEffect(() => {
    mounted.current = true;
    present();
    return () => {
      mounted.current = false;
      cancelFrame();
    };
  }, []);
  useEffect(() => {
    present();
    return cancelFrame;
  }, [countdown.token, countdown.digit]);
  return (
    <Modal
      transparent
      animationType="none"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      visible
      onShow={() => {
        shownToken.current = countdown.token;
        present();
      }}
      onRequestClose={onBack}
      onDismiss={() => onCancel(countdown.token)}
    >
      <View style={styles.overlay} accessibilityViewIsModal>
        <BlurView
          blurTarget={blurTarget}
          blurMethod="dimezisBlurView"
          intensity={40}
          tint="dark"
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim]} />
        <Text
          key={stamp}
          onLayout={() => {
            const state = latest.current.countdown;
            if (`${state.token}:${state.digit}` !== stamp) return;
            layout.current = stamp;
            present();
          }}
          accessibilityRole="timer"
          accessibilityLiveRegion="assertive"
          accessibilityLabel={flow.startCountdown(countdown.digit)}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          style={{
            color: C.lime,
            opacity: 1,
            fontFamily: "IBMPlexMono_500Medium",
            fontSize: Math.min(width * 0.5, 220),
            lineHeight: Math.min(width * 0.65, 280),
            fontVariant: ["tabular-nums"],
            textAlign: "center",
          }}
        >
          {countdown.digit}
        </Text>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: "center", justifyContent: "center" },
  dim: { backgroundColor: "#080F0B55" },
});
