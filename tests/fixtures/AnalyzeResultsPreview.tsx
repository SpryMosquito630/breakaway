/** Isolated visual fixture. Never mount in the shipping app or use for saved reports. */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Play, Pause } from "lucide-react-native";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { Page, useTheme } from "../../src/components/ui";
import { ScalePressable } from "../../src/components/usePressScale";
import { ShotTechnique } from "../../src/components/ShotTechnique";
import { ShotFeedback } from "../../src/components/ShotFeedback";
import type { ShotTechnique as Review } from "../../src/domain/shotTechnique";
import { TechniqueScoreReveal } from "../../src/components/TechniqueScoreReveal";
import { useReducedMotion } from "../../src/hooks/useReducedMotion";

export const sampleTechnique: Review = {
  source: "openai",
  subjective: true,
  label: "AI coaching estimate",
  score: 75,
  confidence: "medium",
  shotStyle: "instep",
  summary: "A steady strike. Keep your ankle firm and finish toward the target.",
  limitations: "Illustrative feedback for visual review only.",
  categories: [
    {
      id: "body_control",
      score: 85,
      reason: "Your standing knee stays stable through contact. Keep your chest steady.",
      timestampSeconds: 0.7,
    },
    {
      id: "striking_action",
      score: 75,
      reason: "Your ankle turns inward before contact. Hold it firm as you strike.",
      timestampSeconds: 1.2,
    },
    {
      id: "follow_through",
      score: 65,
      reason: "Your kicking foot finishes across your body. Continue toward the target.",
      timestampSeconds: 1.8,
    },
  ],
  improvement: { text: "Continue toward the target.", timestampSeconds: 1.8 },
  durationSeconds: 3,
  sampledFrames: 8,
};

/** Uses only bundled licensed media and synthetic feedback; no account/store/service calls. */
export function AnalyzeResultsPreview() {
  const { C, s } = useTheme();
  const [width, setWidth] = useState(350);
  const reducedMotion = useReducedMotion();
  const [reveal, setReveal] = useState<"motion" | "reduced" | null>(null);
  const player = useVideoPlayer(
    require("../../assets/welcome/shot-on-goal.mp4"),
    (video) => {
      video.muted = true;
      video.timeUpdateEventInterval = 0.1;
    },
  );
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: false });
  const { currentTime } = useEvent(player, "timeUpdate", {
    currentTime: 0,
    currentLiveTimestamp: null,
    currentOffsetFromLive: null,
    bufferedPosition: 0,
  });
  const seek = (time: number) => {
    player.pause();
    player.currentTime = time;
  };
  return (
    <Page contentStyle={{ gap: 12, paddingTop: 4 }}>
      {reveal ? (
        <TechniqueScoreReveal
          score={sampleTechnique.score!}
          reducedMotion={reveal === "reduced" || reducedMotion}
          onComplete={() => setReveal(null)}
        />
      ) : null}
      <Text style={s.small}>Sample feedback · visual review only</Text>
      <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
        {(["motion", "reduced"] as const).map((mode) => (
          <ScalePressable
            key={mode}
            accessibilityRole="button"
            accessibilityLabel={
              mode === "motion" ? "Preview score reveal" : "Preview reduced motion reveal"
            }
            onPress={() => setReveal(mode)}
            style={{ minHeight: 48, justifyContent: "center" }}
          >
            <Text style={[s.small, { color: C.green }]}>
              {mode === "motion"
                ? "Preview score reveal"
                : "Preview reduced motion reveal"}
            </Text>
          </ScalePressable>
        ))}
      </View>
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={styles.clip}
      >
        <VideoView
          player={player}
          nativeControls={false}
          contentFit="contain"
          style={{ width: "100%", height: (width * 9) / 16 }}
        />
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? "Pause" : "Play"}
          onPress={() => (isPlaying ? player.pause() : player.play())}
          style={styles.play}
        >
          {isPlaying ? (
            <Pause size={24} color="#FFFFFF" />
          ) : (
            <Play size={24} color="#FFFFFF" />
          )}
        </ScalePressable>
      </View>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel="Return to beginning"
        onPress={() => seek(0)}
        style={styles.timeline}
      >
        <View style={{ height: 6, borderRadius: 3, backgroundColor: C.lineStrong }}>
          <View
            style={{
              height: 6,
              borderRadius: 3,
              width: `${Math.min(100, (currentTime / Math.max(1, player.duration)) * 100)}%`,
              backgroundColor: C.green,
            }}
          />
        </View>
        <Text style={[s.small, { textAlign: "right" }]}>
          {currentTime.toFixed(1)}s / {player.duration.toFixed(1)}s
        </Text>
      </ScalePressable>
      <View
        style={{
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: C.line,
          paddingBottom: 8,
        }}
      >
        <ShotTechnique
          review={sampleTechnique}
          busy={false}
          error=""
          connectionRequired={false}
          retryDisabled
          onRetry={() => {}}
          onSeek={seek}
        />
      </View>
      <ShotFeedback
        review={sampleTechnique}
        duration={3}
        busy={false}
        unavailable={false}
        onSeek={seek}
      />
    </Page>
  );
}
const styles = StyleSheet.create({
  clip: { backgroundColor: "#000000", borderRadius: 16, overflow: "hidden" },
  play: {
    position: "absolute",
    alignSelf: "center",
    top: "50%",
    marginTop: -28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  timeline: { minHeight: 48, justifyContent: "center", gap: 12 },
});
