import { useEffect, useRef } from "react";
import { AppState, Text, type TextProps } from "react-native";

/** A freshly committed native glyph plus a render frame acknowledges each value.
 * Late layout/frame callbacks never acknowledge a newer or unmounted numeral. */
export function PracticeTimerValue({
  stamp,
  enabled,
  onPresented,
  ...props
}: TextProps & {
  stamp: string;
  enabled: boolean;
  onPresented: () => void;
}) {
  const latest = useRef({ stamp, enabled, onPresented });
  latest.current = { stamp, enabled, onPresented };
  const mounted = useRef(true);
  const layout = useRef("");
  const acknowledged = useRef("");
  const frame = useRef<number | null>(null);
  const cancelFrame = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };
  const present = () => {
    const current = latest.current;
    if (
      !mounted.current ||
      !current.enabled ||
      AppState.currentState !== "active" ||
      layout.current !== current.stamp ||
      acknowledged.current === current.stamp ||
      frame.current !== null
    )
      return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const live = latest.current;
      if (
        !mounted.current ||
        !live.enabled ||
        AppState.currentState !== "active" ||
        live.stamp !== current.stamp ||
        layout.current !== current.stamp
      )
        return;
      acknowledged.current = current.stamp;
      live.onPresented();
    });
  };
  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener("change", (status) => {
      if (status !== "active") cancelFrame();
    });
    return () => {
      mounted.current = false;
      cancelFrame();
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    present();
    return cancelFrame;
  }, [stamp, enabled]);
  return (
    <Text
      {...props}
      key={stamp}
      onLayout={() => {
        if (latest.current.stamp !== stamp) return;
        layout.current = stamp;
        present();
      }}
    />
  );
}
