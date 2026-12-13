import { presentMediaLimit } from "../i18n/mediaCopy";
import { presentLocalNotice } from "../i18n/localNotices";
import { useLocale } from "../i18n/LocaleProvider";
import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { canEmbedYoutubeDemo, type YoutubeDrillDemo } from "../domain/drillVideo";
import { useApp } from "../state/AppState";
import { YoutubeDemoFrame } from "./YoutubeDemoFrame";
import { Button, Link, useTheme } from "./ui";

/** No provider request or frame exists before the player explicitly loads it. */
export function OnlineDrillDemo({
  demo,
  preferred = false,
  compact = false,
}: {
  demo: YoutubeDrillDemo;
  preferred?: boolean;
  compact?: boolean;
}) {
  const { text, locale } = useLocale();
  const { C, s } = useTheme();
  const { data } = useApp();
  const focused = useIsFocused();
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [width, setWidth] = useState(0);
  const eligible = canEmbedYoutubeDemo(demo, data.profile.ageBand);
  const limit =
    locale === "es" && demo.viewerCopy
      ? demo.viewerCopy.es.limit
      : presentMediaLimit(demo.limit, locale);
  const time = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  const close = useCallback(() => {
    setLoaded(false);
    setReady(false);
  }, []);
  const failed = useCallback(() => {
    close();
    setError(
      preferred
        ? "Video unavailable. Check your connection and retry."
        : "YouTube demo unavailable. Try again or open the original.",
    );
  }, [close, preferred]);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") close();
    });
    return () => listener.remove();
  }, [close]);
  useEffect(() => {
    if (!focused || !eligible) close();
  }, [focused, eligible, close]);
  useEffect(() => {
    if (!loaded || ready) return;
    const timeout = setTimeout(failed, 20000);
    return () => clearTimeout(timeout);
  }, [loaded, ready, failed]);
  const openOriginal = () => {
    close();
    setError("");
    void Linking.openURL(`${demo.page}&t=${Math.floor(demo.startSeconds)}s`).catch(() =>
      setError("Could not open YouTube. Check your connection and try again."),
    );
  };
  return (
    <View style={{ gap: 10 }}>
      {!compact ? (
        <Text style={preferred ? s.h3 : s.small}>
          {preferred ? text("Technique video") : text("Online demo · YouTube")}
        </Text>
      ) : null}
      {preferred && !compact ? (
        <Text style={s.small}>
          {demo.credit} · {time(demo.startSeconds)}–{time(demo.endSeconds)}
        </Text>
      ) : null}
      {loaded && eligible && focused ? (
        <>
          <View
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            style={{
              height: Math.max(200, (width * 9) / 16),
              minWidth: 200,
              backgroundColor: C.deep,
            }}
          >
            <YoutubeDemoFrame demo={demo} onError={failed} onReady={onReady} />
          </View>
          {!ready ? <Text style={s.small}>{text("Loading YouTube…")}</Text> : null}
          <Link label={text("Close online demo")} onPress={close} />
        </>
      ) : (
        <>
          <Text style={s.small}>
            {preferred && !eligible
              ? text(
                  demo.madeForKids === "unknown"
                    ? "In-app playback is being checked for this video."
                    : data.profile.ageBand === "adult" ||
                        data.profile.ageBand === "13to17"
                      ? "This video is temporarily unavailable."
                      : "In-app YouTube playback is unavailable for this age group.",
                )
              : eligible
                ? text(
                    "Loading connects to YouTube, which receives device and network information. Playback begins when you press Play in its player.",
                  )
                : text(
                    "Watch the public clip on YouTube. This opens another app or website with its own privacy terms.",
                  )}
          </Text>
          {eligible || !preferred ? (
            <Button
              kind="secondary"
              label={
                eligible
                  ? error
                    ? text(preferred ? "Retry video" : "Retry YouTube demo")
                    : text(preferred ? "Watch video" : "Load YouTube demo")
                  : text("Open original on YouTube")
              }
              onPress={
                eligible
                  ? () => {
                      setError("");
                      setReady(false);
                      setLoaded(true);
                    }
                  : openOriginal
              }
            />
          ) : null}
        </>
      )}
      {!compact ? <Text style={s.small}>{limit}</Text> : null}
      {!preferred && eligible ? (
        <Link label={text("Open original on YouTube")} onPress={openOriginal} />
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
          {presentLocalNotice(error, locale)}
        </Text>
      ) : null}
    </View>
  );
}
