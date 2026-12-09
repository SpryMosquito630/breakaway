import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { createVideoPlayer, VideoView } from "expo-video";
import { Button, useTheme } from "./ui";
import { createOwnedPlayerPair } from "../replays/playerPair";
import { replays } from "../replays/storage";
import type { SavedReplay } from "../replays/repository";
import {
  comparisonAlignment,
  comparisonTimes,
  openComparison,
} from "../replays/comparison";
import { techniqueMoments } from "../replays/evidence";
export function ShotComparison({
  records,
  onClose,
}: {
  records: SavedReplay[];
  onClose: () => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const [left, setLeft] = useState(records[0]?.id ?? "");
  const [right, setRight] = useState(records[1]?.id ?? "");
  const [selected, setSelected] = useState<[SavedReplay, SavedReplay] | null>(null);
  return (
    <View style={{ gap: 16 }}>
      <View style={s.row}>
        <Text accessibilityRole="header" style={s.h2}>
          {copy("Compare replays")}
        </Text>
        <Button label={copy("Done")} kind="secondary" onPress={onClose} />
      </View>
      {!selected ? (
        <>
          <Text style={s.body}>
            {copy(
              "Choose two saved clips, then line up the moments you want to watch together.",
            )}
          </Text>
          {(
            [
              ["left", left, setLeft],
              ["right", right, setRight],
            ] as const
          ).map(([side, value, change]) => (
            <View key={side} style={{ gap: 8 }}>
              <Text style={s.h3}>
                {side === "left" ? copy("Clip A") : copy("Clip B")}
              </Text>
              {records.map((record) => (
                <Pressable
                  key={record.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: value === record.id }}
                  accessibilityLabel={`${side === "left" ? copy("Clip A") : copy("Clip B")}: ${record.title}`}
                  onPress={() => change(record.id)}
                  style={({ pressed }) => ({
                    padding: 12,
                    minHeight: 48,
                    borderBottomWidth: 1,
                    borderColor: value === record.id ? C.green : C.line,
                    backgroundColor: value === record.id ? C.soft : "transparent",
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text
                    style={[s.body, { color: value === record.id ? C.green : C.ink }]}
                  >
                    {record.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}
          {left === right ? (
            <Text style={s.small}>{copy("Choose a different clip for B.")}</Text>
          ) : null}
          <Button
            label={copy("Open comparison")}
            disabled={!left || !right || left === right}
            onPress={() => {
              const a = records.find((r) => r.id === left),
                b = records.find((r) => r.id === right);
              if (a && b) setSelected([a, b]);
            }}
          />
        </>
      ) : (
        <>
          <Pair records={selected} />
          <Button
            label={copy("Choose different clips")}
            kind="secondary"
            onPress={() => setSelected(null)}
          />
        </>
      )}
    </View>
  );
}
function Pair({ records }: { records: [SavedReplay, SavedReplay] }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const [source, setSource] = useState<{ leftUri: string; rightUri: string } | null>(
    null,
  );
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const lease = openComparison(replays, records[0].id, records[1].id);
    lease.ready
      .then((uris) => {
        if (active) setSource(uris);
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error
              ? e.message
              : "Could not open these clips. Choose them again.",
          );
      });
    return () => {
      active = false;
      lease.close();
    };
  }, [records]);
  return error ? (
    <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
      {statusCopy(error)}
    </Text>
  ) : source ? (
    <Playback records={records} source={source} />
  ) : (
    <Text accessibilityLiveRegion="polite" style={s.body}>
      {copy("Opening saved videos…")}
    </Text>
  );
}
function Playback({
  records,
  source,
}: {
  records: [SavedReplay, SavedReplay];
  source: { leftUri: string; rightUri: string };
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const [owned, setOwned] = useState<ReturnType<
    typeof createOwnedPlayerPair<ReturnType<typeof createVideoPlayer>>
  > | null>(null);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    try {
      const resource = createOwnedPlayerPair(
        [source.leftUri, source.rightUri],
        createVideoPlayer,
        (player) => {
          player.muted = true;
          player.loop = false;
          player.playbackRate = 0.5;
        },
        (player) => {
          try {
            player.timeUpdateEventInterval = 0;
            player.pause();
          } finally {
            player.release();
          }
        },
      );
      setOwned(resource);
      return () => resource.dispose();
    } catch {
      setFailure(
        "Could not open both video players. Close comparison and choose the clips again.",
      );
    }
  }, [source]);
  if (failure)
    return (
      <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
        {statusCopy(failure)}
      </Text>
    );
  return owned ? (
    <ComparisonControls records={records} players={owned.players} />
  ) : (
    <Text accessibilityLiveRegion="polite" style={s.body}>
      {copy("Preparing playback…")}
    </Text>
  );
}
function ComparisonControls({
  records,
  players,
}: {
  records: [SavedReplay, SavedReplay];
  players: [ReturnType<typeof createVideoPlayer>, ReturnType<typeof createVideoPlayer>];
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const { width } = useWindowDimensions();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [times, setTimes] = useState([0, 0]);
  const [lengths, setLengths] = useState([0, 0]);
  const [origins, setOrigins] = useState([0, 0]);
  const alignment = comparisonAlignment(lengths[0], lengths[1], origins[0], origins[1]);
  const elapsed = Math.max(0, times[0] - origins[0]);
  function pause() {
    players.forEach((p) => p.pause());
    setPlaying(false);
  }
  function seek(index: number, time: number) {
    const p = players[index];
    p.seekBy(
      Math.max(0, Math.min(Math.max(0, p.duration - 0.001), time)) - p.currentTime,
    );
    setTimes(players.map((item) => item.currentTime));
  }
  function sharedSeek(time: number) {
    pause();
    if (!alignment) return;
    const target = comparisonTimes(alignment, time);
    seek(0, target.left);
    seek(1, target.right);
    setTimes(players.map((p) => p.currentTime));
  }
  useEffect(() => {
    const read = () => {
      setReady(players.every((p) => p.status === "readyToPlay" && p.duration > 0));
      setLengths(players.map((p) => (Number.isFinite(p.duration) ? p.duration : 0)));
      setTimes(players.map((p) => p.currentTime));
    };
    const subscriptions = players.flatMap((p, index) => {
      p.timeUpdateEventInterval = 1 / 24;
      return [
        p.addListener("sourceLoad", read),
        p.addListener("statusChange", (event) => {
          read();
          if (event.status === "error") {
            players.forEach((v) => v.pause());
            setPlaying(false);
            setError(
              "A saved video could not be played on this device. Choose another clip or re-export the original as H.264 MP4.",
            );
          }
        }),
        p.addListener("timeUpdate", read),
        p.addListener("playingChange", (event) => {
          if (index === 0) setPlaying(event.isPlaying);
        }),
      ];
    });
    read();
    return () => {
      subscriptions.forEach((sub) => sub.remove());
    };
  }, [players]);
  useEffect(() => {
    if (!playing || !alignment) return;
    const timer = setInterval(() => {
      const target = comparisonTimes(alignment, players[0].currentTime - alignment.left);
      if (
        target.elapsed >= alignment.duration - 0.04 ||
        players.some((p) => p.status === "error")
      ) {
        players.forEach((p) => p.pause());
        seek(0, target.left);
        seek(1, target.right);
        setPlaying(false);
      } else if (Math.abs(players[1].currentTime - target.right) > 0.12)
        seek(1, target.right);
    }, 40);
    return () => clearInterval(timer);
  }, [playing, alignment?.left, alignment?.right, alignment?.duration, players]);
  return (
    <View style={{ gap: 16 }}>
      <Text style={s.small}>
        {copy(
          "Align manually. Scores are subjective estimates from separate reviews; this view does not measure improvement.",
        )}
      </Text>
      <View style={{ flexDirection: width >= 600 ? "row" : "column", gap: 16 }}>
        {players.map((player, index) => (
          <View key={index} style={{ gap: 8, flex: 1, minWidth: 0 }}>
            <Text style={s.h3}>
              {index === 0 ? "A" : "B"} · {records[index].title}
            </Text>
            <Text style={s.small}>
              {records[index].report?.technique
                ? copy("AI review available · subjective observations")
                : copy("No AI review · manual playback")}
            </Text>
            <VideoView
              player={player}
              nativeControls={false}
              contentFit="contain"
              style={{
                width: "100%",
                aspectRatio: 16 / 9,
                backgroundColor: C.soft,
                borderRadius: 12,
              }}
            />
            <View style={[s.row, { gap: 8, flexWrap: "wrap" }]}>
              <Button
                label={format("Back {0}", index === 0 ? "A" : "B")}
                accessibilityLabel={format(
                  "Step clip {0} back 0.1 seconds",
                  index === 0 ? "A" : "B",
                )}
                kind="secondary"
                disabled={!ready}
                onPress={() => {
                  pause();
                  seek(index, times[index] - 0.1);
                }}
              />
              <Text style={[s.small, { fontVariant: ["tabular-nums"] }]}>
                {times[index].toFixed(2)} / {lengths[index].toFixed(2)} s
              </Text>
              <Button
                label={format("Next {0}", index === 0 ? "A" : "B")}
                accessibilityLabel={format(
                  "Step clip {0} forward 0.1 seconds",
                  index === 0 ? "A" : "B",
                )}
                kind="secondary"
                disabled={!ready}
                onPress={() => {
                  pause();
                  seek(index, times[index] + 0.1);
                }}
              />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {techniqueMoments(
                records[index].report?.technique ?? null,
                records[index].analysis.duration,
              ).map((moment) => (
                <Pressable
                  key={moment.id}
                  accessibilityRole="button"
                  accessibilityLabel={format(
                    "Clip {0} {1} at {2} seconds",
                    index === 0 ? "A" : "B",
                    statusCopy(moment.title),
                    moment.time.toFixed(2),
                  )}
                  disabled={!ready}
                  onPress={() => {
                    pause();
                    seek(index, moment.time);
                  }}
                  style={{
                    minHeight: 48,
                    paddingHorizontal: 8,
                    justifyContent: "center",
                  }}
                >
                  <Text style={[s.small, { color: C.green }]}>
                    {statusCopy(moment.title)} · {moment.time.toFixed(2)} s
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {statusCopy(error)}
        </Text>
      ) : null}
      <Button
        label={copy("Use current frames as start")}
        kind="secondary"
        disabled={!ready || playing || times.some((time, i) => time >= lengths[i] - 0.05)}
        onPress={() => {
          pause();
          setOrigins(players.map((p) => p.currentTime));
        }}
      />
      <Text accessibilityLiveRegion="polite" style={s.small}>
        {copy("Shared time")}
        {Math.min(elapsed, alignment?.duration ?? 0).toFixed(2)} /{" "}
        {(alignment?.duration ?? 0).toFixed(2)}
        {copy("s · starts A")}
        {origins[0].toFixed(2)}
        {copy("s, B")} {origins[1].toFixed(2)}
        {copy("s · 0.5×")}
      </Text>
      <View style={{ gap: 8 }}>
        <Button
          label={playing ? copy("Pause both clips") : copy("Play both clips")}
          disabled={(!playing && !ready) || !alignment || !!error}
          onPress={() => {
            if (playing) pause();
            else if (alignment) {
              const target = comparisonTimes(
                alignment,
                elapsed >= alignment.duration - 0.05 ? 0 : elapsed,
              );
              seek(0, target.left);
              seek(1, target.right);
              players.forEach((p) => p.play());
            }
          }}
        />
        <Button
          label={copy("Return to aligned start")}
          kind="secondary"
          disabled={!ready || !alignment}
          onPress={() => sharedSeek(0)}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button
            label={copy("Both −0.1 s")}

            kind="secondary"
            disabled={!ready || !alignment}
            onPress={() => sharedSeek(elapsed - 0.1)}
          />
          <Button
            label={copy("Both +0.1 s")}

            kind="secondary"
            disabled={!ready || !alignment}
            onPress={() => sharedSeek(elapsed + 0.1)}
          />
        </View>
      </View>
    </View>
  );
}
