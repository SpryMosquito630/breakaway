import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Alert,
  AppState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Modal,
  ScrollView,
  View,
  useWindowDimensions,
  type PressableProps,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { randomUUID } from "expo-crypto";
import { createHostedOperationIds } from "../coachAi/hostedOperations";
import { createVideoPlayer, VideoView } from "expo-video";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  X,
  Settings2,
  Bookmark,
  Camera,
  ArrowLeftRight,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  StepBack,
  StepForward,
  Upload,
} from "lucide-react-native";
import { Button, Disclosure, IconButton, Page, useTheme } from "../components/ui";
import { ScalePressable } from "../components/usePressScale";
import { haptic } from "../utils/haptics";
import { ReplayAnalysis } from "../domain/replay";
import { replays } from "../replays/storage";
import { bodyTrackingDefaults, canStartBodyTracking } from "../domain/shotTracking";
import { createShotTransferGate } from "../domain/shotTransfer";
import { createClipUrlOwner } from "../domain/clipUrlOwner";
import { keyboardClipSeek } from "../domain/clipPlayback";
import { videoPreviewSize, type PreviewFit } from "../domain/videoPreview";
import { shotVideoDisplaySize, type ShotVideoSize } from "../domain/shotVideoMetadata";
import {
  ShotTargetSelection,
  ShotTargetTapOverlay,
} from "../components/ShotTargetSelection";
import { ShotTargetEvidence } from "../components/ShotTargetEvidence";
import {
  targetSelectionAvailable,
  targetSelectionKey,
  type ShotTargetSelection as TargetSelection,
} from "../domain/shotTarget";
import { ShotPoseOverlay } from "../components/ShotPoseOverlay";
import { ShotSpeed } from "../components/ShotSpeed";
import { ShotPracticeOptions } from "../components/ShotPracticeOptions";
import { ShotComparison } from "../components/ShotComparison";
import { ShotEvidence } from "../components/ShotEvidence";
import { ShotReplayLibrary } from "../components/ShotReplayLibrary";
import { ReplayTakeaway } from "../components/ReplayTakeaway";
import { AnalysisPanes, type AnalysisPane } from "../components/AnalysisPanes";
import { ShotTechnique } from "../components/ShotTechnique";
import {
  validShotTechnique,
  type ShotTechnique as TechniqueReview,
} from "../domain/shotTechnique";
import {
  poseHasBody,
  poseMatchesVideo,
  shotPoseAt,
  validShotPose,
} from "../domain/shotPose";
import {
  clipForm,
  shotSourceHash,
  validateClipAsset,
  ClipValidationError,
  discoverService,
  requestService,
  prepareShotReview,
  type JointResult,
} from "../coachAi/service";
import { emptyShotSpeed } from "../domain/shotSpeed";
import type { ReplayReport } from "../replays/report";
import { replayMetadataIssue, replayPlaybackError } from "../replays/compatibility";
import { saveLatest } from "../replays/saveLatest";
import { ReplayInput, SavedReplay } from "../replays/repository";
import { reviewThenTrack, waitForShotTask } from "../coachAi/shotReviewPreparation";
import { ServiceError } from "../coachAi/serviceResponse";
import { HOSTED_ANALYSIS_CONFIG } from "../config/hostedAnalysis";

type Clip = {
  id: string;
  uri: string;
  input?: ReplayInput;
  width: number;
  height: number;
  duration: number;
  report?: ReplayReport;
  saved: boolean;
};

export function ShotAnalysis({ navigation }: { navigation?: any } = {}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const { fontScale } = useWindowDimensions();
  const [clip, setClip] = useState<Clip | null>(null);
  const [pane, setPane] = useState<AnalysisPane>("new");
  const [errorPane, setErrorPane] = useState<AnalysisPane>("new");
  const [comparing, setComparing] = useState(false);
  const [managingReports, setManagingReports] = useState(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) setComparing(false);
  }, [focused]);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") setComparing(false);
    });
    return () => listener.remove();
  }, []);
  const [history, setHistory] = useState<SavedReplay[]>([]);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [picking, setPicking] = useState(false);
  const mounted = useRef(true);
  const opened = useRef<string | null>(null);
  const clipUrls = useMemo(() => createClipUrlOwner((uri) => replays.release(uri)), []);
  const generation = useRef(0);
  const pickerPending = useRef(false);
  const currentId = useRef<string | null>(null);
  const beforeReplace = useRef<(() => Promise<boolean>) | null>(null);
  function changePane(next: AnalysisPane) {
    // A late picker/open result must not replace a newer landing destination.
    generation.current++;
    setPane(next);
    setManagingReports(false);
  }
  useEffect(() => {
    const reportsLanding = pane === "reports" && !clip && !comparing;
    navigation?.setOptions({
      headerRight: () => (
        <IconButton
          label={
            reportsLanding
              ? copy(managingReports ? "Close report options" : "Report options")
              : copy("Settings")
          }
          icon={reportsLanding && managingReports ? X : Settings2}
          onPress={() =>
            reportsLanding
              ? setManagingReports((current) => !current)
              : navigation.navigate("Settings")
          }
        />
      ),
    });
  }, [navigation, pane, clip, comparing, managingReports, locale]);
  useEffect(() => {
    mounted.current = true;
    const refresh = () =>
      void replays
        .list()
        .then((items) => {
          if (mounted.current) {
            setHistory(items);
            setHistoryError("");
          }
        })
        .catch((e) => {
          if (mounted.current) setHistoryError(e.message);
        });
    refresh();
    const unsubscribe = replays.subscribe(refresh);
    return () => {
      mounted.current = false;
      generation.current++;
      unsubscribe();
      clipUrls.clear();
      opened.current = null;
    };
  }, [clipUrls]);
  function replace(next: Clip | null) {
    generation.current++;
    currentId.current = next?.id ?? null;
    if (opened.current && opened.current !== next?.uri) clipUrls.release(opened.current);
    opened.current = next?.uri ?? null;
    setClip(next);
  }
  async function pick(camera: boolean) {
    if (pickerPending.current) return;
    pickerPending.current = true;
    const request = ++generation.current;
    setPicking(true);
    setErrorPane("new");
    setError("");
    let pickerAssets: ImagePicker.ImagePickerAsset[] = [];
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!mounted.current || request !== generation.current) return;
        if (!permission.granted) {
          setError(
            "Allow camera access in your device settings to record, or choose an existing video.",
          );
          return;
        }
      }
      const result = await (camera
        ? ImagePicker.launchCameraAsync({
            mediaTypes: ["videos"],
            videoMaxDuration: 30,
            videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
            videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
          })
        : ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["videos"],
            allowsMultipleSelection: false,
            // iOS otherwise copies the full-size PHAsset without compression.
            // The system exports the selected representation; no movement is cropped.
            videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
          }));
      pickerAssets = result.assets ?? [];
      pickerAssets.forEach((asset) => clipUrls.acquire(asset.uri));
      if (result.canceled || !mounted.current || request !== generation.current) return;
      const asset = result.assets[0];
      const pickedDuration = (asset.duration ?? 0) / (Platform.OS === "web" ? 1 : 1000);
      if (pickedDuration > 30.05) {
        setError("Choose a clip up to 30 seconds.");
        return;
      }
      await validateClipAsset(asset);
      if (!mounted.current || request !== generation.current) return;
      if (beforeReplace.current && !(await beforeReplace.current())) return;
      if (!mounted.current || request !== generation.current) return;
      replace({
        id: `replay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
        uri: asset.uri,
        input: { uri: asset.uri, file: asset.file, mimeType: asset.mimeType },
        width: asset.width || 0,
        height: asset.height || 0,
        duration: pickedDuration,
        saved: false,
      });
      setPane("new");
    } catch (error) {
      if (mounted.current && request === generation.current)
        setError(
          error instanceof ClipValidationError
            ? error.message
            : "Could not prepare the video. Try again or choose another clip.",
        );
    } finally {
      pickerAssets.forEach((asset) => {
        if (asset.uri !== opened.current) clipUrls.release(asset.uri);
      });
      pickerPending.current = false;
      if (mounted.current) setPicking(false);
    }
  }
  async function open(item: SavedReplay) {
    const request = ++generation.current;
    setErrorPane("reports");
    setError("");
    try {
      const uri = await replays.open(item.id);
      clipUrls.acquire(uri);
      if (!mounted.current || request !== generation.current) {
        clipUrls.release(uri);
        return;
      }
      replace({
        id: item.id,
        uri,
        width: item.analysis.width,
        height: item.analysis.height,
        duration: item.analysis.duration,
        report: item.report,
        saved: true,
      });
      setPane("reports");
    } catch (e) {
      if (mounted.current && request === generation.current)
        setError(e instanceof Error ? e.message : "Could not open this replay.");
    }
  }
  function remove(item: SavedReplay) {
    setErrorPane("reports");
    const action = () =>
      void replays
        .remove(item.id)
        .then(() => {
          if (mounted.current && currentId.current === item.id) replace(null);
        })
        .catch((e) => {
          if (mounted.current) setError(e.message);
        });
    const message =
      "This video and its saved replay will be permanently deleted from this device.";
    if (Platform.OS === "web") {
      if (window.confirm(statusCopy(message))) action();
    } else
      Alert.alert(copy("Delete replay?"), statusCopy(message), [
        { text: copy("Cancel"), style: "cancel" },
        { text: copy("Delete"), style: "destructive", onPress: action },
      ]);
  }
  function clearHistory() {
    const action = () =>
      void replays
        .clear()
        .then(() => {
          if (mounted.current) {
            replace(null);
            setHistoryError("");
          }
        })
        .catch((e) => {
          if (mounted.current) setHistoryError(e.message);
        });
    const message =
      "All saved replay videos will be permanently deleted. Your training history will stay.";
    if (Platform.OS === "web") {
      if (window.confirm(statusCopy(message))) action();
    } else
      Alert.alert(copy("Clear saved replays?"), statusCopy(message), [
        { text: copy("Cancel"), style: "cancel" },
        { text: copy("Clear replays"), style: "destructive", onPress: action },
      ]);
  }
  const pickerActions = (
    <View style={styles.captureActions}>
      <View
        style={[styles.captureButtons, fontScale > 1.25 && styles.captureButtonsStacked]}
      >
        {[
          { label: copy("Choose video"), icon: Upload, camera: false },
          { label: copy("Record"), icon: Camera, camera: true },
        ].map(({ label, icon: Icon, camera }) => (
          <ScalePressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: picking, busy: picking }}
            disabled={picking}
            onPress={() => {
              haptic(camera ? "medium" : "light");
              void pick(camera);
            }}
            style={({ pressed }) => [
              styles.captureButton,
              {
                backgroundColor: camera ? C.lime : C.soft,
                borderColor: camera ? C.lime : C.lineStrong,
                opacity: picking ? 0.4 : pressed ? 0.75 : 1,
              },
            ]}
          >
            <Icon
              size={18}
              color={camera ? C.onLime : C.ink}
              strokeWidth={1.5}
              aria-hidden={true}
            />
            <Text
              style={[styles.captureButtonLabel, { color: camera ? C.onLime : C.ink }]}
            >
              {picking ? copy("Opening…") : label}
            </Text>
          </ScalePressable>
        ))}
      </View>
    </View>
  );
  const errorMessage = error ? (
    <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
      {statusCopy(error)}
    </Text>
  ) : null;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AnalysisPanes
        pane={pane}
        onChange={changePane}
        active={!clip && !comparing}
        newClip={
          <Page contentStyle={{ gap: 20, paddingTop: 4 }}>
            <View style={[styles.captureStage, { backgroundColor: C.soft }]}>
              {(["topLeft", "topRight", "bottomLeft", "bottomRight"] as const).map(
                (corner) => (
                  <View
                    key={corner}
                    pointerEvents="none"
                    style={[styles.frameCorner, styles[corner], { borderColor: C.muted }]}
                  />
                ),
              )}
              <Camera size={40} strokeWidth={1.5} color={C.muted} aria-hidden={true} />
              <Text style={[s.small, { textAlign: "center" }]}>
                {copy("Keep your body and ball in frame.")}
              </Text>
            </View>
            {pickerActions}
            {errorPane === "new" ? errorMessage : null}
          </Page>
        }
        reports={
          <Page contentStyle={{ gap: 16, paddingTop: 4 }}>
            {managingReports ? (
              <Button
                label={copy("Settings")}
                kind="secondary"
                onPress={() => navigation?.navigate("Settings")}
              />
            ) : null}
            {managingReports && history.length >= 2 ? (
              <Button
                label={copy("Compare saved clips")}
                kind="secondary"
                onPress={() => {
                  generation.current++;
                  setComparing(true);
                }}
              />
            ) : null}
            <ShotReplayLibrary
              records={history}
              manage={managingReports}
              active={focused && pane === "reports" && !clip && !comparing}
              onOpen={(item) => void open(item)}
              onDelete={remove}
            />
            {!history.length && !managingReports ? (
              <Button label={copy("New clip")} onPress={() => changePane("new")} />
            ) : null}
            {errorPane === "reports" ? errorMessage : null}
            {historyError ? (
              <>
                <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
                  {statusCopy(historyError)}
                </Text>
                <Button
                  kind="secondary"
                  label={copy("Clear saved replays")}
                  onPress={clearHistory}
                />
              </>
            ) : null}
          </Page>
        }
      />
      {clip ? (
        <Page contentStyle={{ gap: 16, paddingTop: 4 }}>
          <ShotReview
            key={clip.id}
            clip={clip}
            picking={picking}
            replacementActions={pickerActions}
            onClose={() => replace(null)}
            beforeReplace={beforeReplace}
            onSaved={() =>
              setClip((current) =>
                current?.id === clip.id ? { ...current, saved: true } : current,
              )
            }
          />
          {errorMessage}
        </Page>
      ) : null}
      {comparing ? (
        <Page contentStyle={{ gap: 16 }}>
          <ShotComparison records={history} onClose={() => setComparing(false)} />
        </Page>
      ) : null}
    </View>
  );
}

function ShotReview({
  clip,
  picking,
  onSaved,
  replacementActions,
  onClose,
  beforeReplace,
}: {
  beforeReplace: { current: (() => Promise<boolean>) | null };
  onClose: () => void;
  replacementActions: ReactNode;
  clip: Clip;
  picking: boolean;
  onSaved: () => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const modalInsets = {
    paddingTop: Math.max(24, insets.top + 16),
    paddingBottom: Math.max(24, insets.bottom + 16),
    paddingLeft: Math.max(24, insets.left + 16),
    paddingRight: Math.max(24, insets.right + 16),
  };
  const transferGate = useMemo(
    () => createShotTransferGate<TargetSelection | null>(),
    [clip.id],
  );
  const [transferNotice, setTransferNotice] = useState(false);
  const [pose, setPose] = useState<JointResult | null>(clip.report?.pose ?? null);
  const [targetEnabled, setTargetEnabled] = useState(false);
  const [targetSelection, setTargetSelection] = useState<TargetSelection | null>(
    clip.report?.pose?.targetSelection ?? clip.report?.technique?.targetSelection ?? null,
  );
  const [targetDraft, setTargetDraft] = useState<TargetSelection | null>(null);
  const [targetEditing, setTargetEditing] = useState(false);
  const [targetHashBusy, setTargetHashBusy] = useState(false);
  const [targetError, setTargetError] = useState("");
  const targetHash = useRef<string | null>(null);
  const [poseBusy, setPoseBusy] = useState(false);
  const [poseError, setPoseError] = useState("");
  const [clipBlocked, setClipBlocked] = useState(false);
  const [technique, setTechnique] = useState<TechniqueReview | null>(
    clip.report?.technique ?? null,
  );
  const [techniqueBusy, setTechniqueBusy] = useState(false);
  const [techniqueError, setTechniqueError] = useState("");
  const [techniqueConnectionRequired, setTechniqueConnectionRequired] = useState(false);
  const [showPose, setShowPose] = useState<boolean>(
    clip.report?.showPose ?? bodyTrackingDefaults.enabled,
  );
  const [showLabels, setShowLabels] = useState(clip.report?.showLabels ?? true);
  const [kickingFoot, setKickingFoot] = useState<"left" | "right" | null>(
    clip.report?.kickingFoot ?? null,
  );
  const [measurement, setMeasurement] = useState(
    clip.report?.measurement ?? emptyShotSpeed(),
  );
  const [exitPrompt, setExitPrompt] = useState(false);
  const [exitBusy, setExitBusy] = useState(false);
  const persistenceAbort = useRef(new AbortController());
  const pendingSave = useRef<Promise<void>>(Promise.resolve());
  const persisted = useRef(clip.saved);
  const [dirty, setDirty] = useState(false);
  useEffect(() => replays.retain(clip.id), [clip.id]);
  const poseAbort = useRef<AbortController | null>(null);
  const operationId = useRef(createHostedOperationIds(randomUUID));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.5);
  const { height: windowHeight, width: windowWidth, fontScale } = useWindowDimensions();
  const stackedMetrics = fontScale > 1.3 || windowWidth < 340;
  const [videoWidth, setVideoWidth] = useState(0);
  const [previewFit, setPreviewFit] = useState<PreviewFit>("cover");
  const [time, setTime] = useState(0);
  // The mounted player is authoritative; picker duration units differ by platform.
  const [duration, setDuration] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [dimensions, setDimensions] = useState({
    width: clip.width > 0 ? clip.width : 16,
    height: clip.height > 0 ? clip.height : 9,
  });
  // Preview-only framing; analysis and saved clips always use the full source.
  const previewSize = videoPreviewSize(
    dimensions,
    videoWidth || Math.max(1, windowWidth - 40),
    windowHeight,
    previewFit,
  );
  const timelineWidth = useRef(1);
  const timelinePressX = useRef<number | null>(null);
  const [videoError, setVideoError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [replacing, setReplacing] = useState(false);
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);

  // This screen owns one player for the selected clip; avoid source replacement
  // during ordinary review renders (including body-overlay updates).
  const player = useMemo(() => {
    const p = createVideoPlayer(clip.uri);
    p.loop = false;
    p.muted = true;
    p.playbackRate = 0.5;
    return p;
  }, [clip.uri]);
  useEffect(() => {
    mounted.current = true;
    const updateDimensions = (trackSize: ShotVideoSize | undefined) => {
      const size = shotVideoDisplaySize(
        Platform.OS,
        { width: clip.width, height: clip.height },
        trackSize,
      );
      if (size)
        setDimensions((current) =>
          current.width === size.width && current.height === size.height ? current : size,
        );
    };
    const readMetadata = () => {
      if (Number.isFinite(player.duration) && player.duration > 0)
        setDuration(player.duration);
      updateDimensions(player.availableVideoTracks[0]?.size);
    };
    const load = player.addListener("sourceLoad", (e) => {
      if (Number.isFinite(e.duration) && e.duration > 0) setDuration(e.duration);
      updateDimensions(e.availableVideoTracks[0]?.size);
    });
    const status = player.addListener("statusChange", (e) => {
      setLoaded(e.status === "readyToPlay");
      if (e.status === "readyToPlay") readMetadata();
      setVideoError(e.status === "error" ? replayPlaybackError : "");
    });
    const tick = player.addListener("timeUpdate", (e) => {
      setTime(e.currentTime);
      readMetadata();
    });
    const play = player.addListener("playingChange", (e) => setPlaying(e.isPlaying));
    player.timeUpdateEventInterval = 1 / 24;
    const background = AppState.addEventListener("change", (state) => {
      if (state !== "active") player.pause();
    });
    if (player.status === "readyToPlay") {
      setLoaded(true);
      readMetadata();
    }
    return () => {
      mounted.current = false;
      load.remove();
      status.remove();
      tick.remove();
      play.remove();
      background.remove();
      persistenceAbort.current.abort();
      poseAbort.current?.abort();
      player.pause();
      player.timeUpdateEventInterval = 0;
      player.release();
    };
  }, [player]);
  useEffect(() => {
    if (!focused || picking) player.pause();
  }, [focused, picking, player]);
  useEffect(() => {
    if (!focused || picking) {
      transferGate.cancel();
      setTransferNotice(false);
    }
  }, [focused, picking, transferGate]);
  useEffect(() => {
    transferGate.activate();
    return () => transferGate.dispose();
  }, [transferGate]);

  function sourceAsset() {
    return {
      uri: clip.uri,
      width: dimensions.width,
      height: dimensions.height,
      type: "video" as const,
      duration: duration * 1000,
      file: clip.input?.file as File | undefined,
    };
  }
  async function beginTargetSelection(available = targetEnabled): Promise<void> {
    if (poseAbort.current || targetHashBusy || !available) return;
    player.pause();
    setTargetError("");
    setTargetHashBusy(true);
    try {
      const hash = await shotSourceHash(sourceAsset());
      if (!mounted.current) return;
      targetHash.current = hash;
      setTargetDraft({
        version: 1,
        sourceSha256: hash,
        timestampSeconds: Math.max(0, player.currentTime),
        point: { x: 0.5, y: 0.5 },
      });
      setPreviewFit("contain");
      setTargetEditing(true);
    } catch (error) {
      if (mounted.current)
        setTargetError(
          error instanceof Error
            ? error.message
            : "This video could not be read. Choose it again.",
        );
    } finally {
      if (mounted.current) setTargetHashBusy(false);
    }
  }
  useEffect(() => {
    if (
      targetEditing &&
      targetDraft &&
      Math.abs(time - targetDraft.timestampSeconds) > 0.125
    )
      setTargetDraft(null);
  }, [targetEditing, targetDraft, time]);
  function clearTargetSelection() {
    setTargetSelection(null);
    setTargetDraft(null);
    setTargetEditing(false);
    setTargetError("");
    setPose(null);
    setTechnique(null);
    setPoseError("");
    setTechniqueError("");
  }
  function cancelTransfer() {
    transferGate.cancel();
    setTransferNotice(false);
  }
  function requestAnalysis(selectedTarget: TargetSelection | null = targetSelection) {
    if (!usable || poseAbort.current || clipBlocked || picking || !focused) return;
    player.pause();
    transferGate.request(selectedTarget);
    setTransferNotice(true);
  }
  async function approveTransfer(): Promise<void> {
    setTransferNotice(false);
    await transferGate.approve((selectedTarget) => analyzeBody(selectedTarget));
  }
  async function analyzeBody(
    selectedTarget: TargetSelection | null = targetSelection,
  ): Promise<void> {
    if (
      !canStartBodyTracking({
        usable,
        busy: !!poseAbort.current,
      })
    )
      return;
    if (clipBlocked || picking || !focused) return;
    const abort = new AbortController();
    poseAbort.current = abort;
    setPoseBusy(true);
    setPoseError("");
    setTechniqueError("");
    setTechniqueConnectionRequired(false);
    setTechniqueBusy(true);
    player.pause();
    const timeout = setTimeout(() => abort.abort(), 100000);
    let choosePlayer = false;
    try {
      const service = await waitForShotTask(abort.signal, () =>
        discoverService(abort.signal),
      );
      if (abort.signal.aborted || !mounted.current) return;
      setTargetEnabled(targetSelectionAvailable(service));
      if (!selectedTarget && targetSelectionAvailable(service)) {
        // Consent permits discovery, but a capable connection still waits for a
        // local player choice and a fresh disclosure before any video upload.
        choosePlayer = true;
        return;
      }
      if (selectedTarget && !targetSelectionAvailable(service))
        throw new Error(
          "Player selection is unavailable on this connection. Clear the selection to review without a chosen player.",
        );
      if (!service?.jointViewAvailable)
        throw new Error(
          "Body tracking is unavailable right now. You can still review and save your video.",
        );
      if (abort.signal.aborted) throw new Error("Body tracking cancelled.");
      const form = await waitForShotTask(abort.signal, () =>
        clipForm(sourceAsset(), undefined, selectedTarget ?? undefined),
      );
      const preparation = await prepareShotReview(service, abort.signal);
      if (abort.signal.aborted || !mounted.current) return;
      if (preparation.status !== "ready") {
        setTechniqueBusy(false);
        setTechniqueConnectionRequired(preparation.status === "connection_required");
        setTechniqueError(
          preparation.status === "connection_required"
            ? service.hosted
              ? "Your analysis connection expired. Retry technique review."
              : "Open your connected preview link on this phone, then retry technique review. Body tracking can still finish."
            : preparation.status === "restore_failed"
              ? "Your connection could not be restored. Open your connected preview link and retry. Body tracking can still finish."
              : "Technique review is unavailable on this connection. Body tracking can still finish.",
        );
      }
      const result = await reviewThenTrack<JointResult>({
        signal: abort.signal,
        review:
          preparation.status === "ready"
            ? async () => {
                const review = await requestService<unknown>(
                  preparation.service,
                  "shot-review",
                  form,
                  abort.signal,
                  false,
                  undefined,
                  operationId.current(
                    clip.id,
                    "shot-review",
                    targetSelectionKey(selectedTarget),
                  ),
                  selectedTarget ?? undefined,
                );
                if (abort.signal.aborted || !mounted.current) return null;
                if (!validShotTechnique(review, duration))
                  throw Error("The technique review could not be read. Try again.");
                if (
                  review.pose != null &&
                  (!validShotPose(review.pose) ||
                    !poseMatchesVideo(
                      review.pose,
                      dimensions.width,
                      dimensions.height,
                      duration,
                    ))
                )
                  throw Error(
                    "The technique review could not be aligned with this video.",
                  );
                setTechnique(review);
                return review.pose ?? null;
              }
            : null,
        track: () =>
          requestService<JointResult>(
            service,
            "pose",
            form,
            abort.signal,
            false,
            undefined,
            operationId.current(clip.id, "pose", targetSelectionKey(selectedTarget)),
            selectedTarget ?? undefined,
          ),
        onReviewError: (error) => {
          if (mounted.current) {
            const connectionRequired =
              error instanceof ServiceError &&
              ["pair_required", "auth_required", "unauthorized"].includes(
                error.code ?? "",
              );
            setTechniqueConnectionRequired(connectionRequired);
            setTechniqueError(
              connectionRequired
                ? service.hosted
                  ? "Your analysis connection expired. Retry technique review."
                  : "Open your connected preview link on this phone, then retry technique review. Body tracking can still finish."
                : error instanceof Error
                  ? error.message
                  : "Technique review could not finish.",
            );
          }
        },
        onReviewSettled: () => {
          if (mounted.current) setTechniqueBusy(false);
        },
      });
      if (abort.signal.aborted) throw new Error("Body tracking cancelled.");
      if (!mounted.current) return;
      if (!validShotPose(result))
        throw new Error("The body tracking result could not be read. Try again.");
      if (!poseMatchesVideo(result, dimensions.width, dimensions.height, duration))
        throw new Error(
          "Tracking could not be aligned with this video. Try a new recording.",
        );
      if (!poseHasBody(result))
        throw new Error(
          "No clear body landmarks were found. Keep one whole person visible and try again.",
        );
      setPose(result);
      setShowPose(true);
      setShowLabels(true);
      seek(0);
    } catch (e) {
      if (mounted.current && e instanceof ClipValidationError) {
        setClipBlocked(true);
        setReplacing(true);
        setTechniqueError("");
      }
      if (mounted.current && abort.signal.aborted)
        setTechniqueError("Review stopped. Your video is still available.");
      if (mounted.current)
        setPoseError(
          abort.signal.aborted
            ? "Body tracking stopped. Your video is still available for review."
            : e instanceof Error
              ? e.message
              : "Body tracking could not finish. Try again.",
        );
    } finally {
      clearTimeout(timeout);
      if (poseAbort.current === abort) poseAbort.current = null;
      if (mounted.current) {
        setPoseBusy(false);
        setTechniqueBusy(false);
        if (choosePlayer && !abort.signal.aborted) void beginTargetSelection(true);
      }
    }
  }
  function seek(next: number) {
    if (!Number.isFinite(next)) return;
    player.pause();
    const value = Math.max(0, Math.min(Math.max(0, duration - 0.001), next));
    player.seekBy(value - player.currentTime);
    // Read back the player clock; never draw a requested pose over an unseeked frame.
    setTime(player.currentTime);
  }
  const report = useMemo<ReplayReport>(
    () => ({
      version: 1,
      pose,
      technique,
      measurement,
      kickingFoot,
      showPose,
      showLabels,
    }),
    [pose, technique, measurement, kickingFoot, showPose, showLabels],
  );
  const latestReport = useRef(report);
  latestReport.current = report;
  async function save(): Promise<boolean> {
    if (!loaded || replayMetadataIssue(duration, dimensions.width, dimensions.height))
      return false;
    const snapshot = latestReport.current;
    const analysis: ReplayAnalysis = {
      width: dimensions.width,
      height: dimensions.height,
      duration,
      detector: "manual-review",
      frames: [{ time: 0, x: null, y: null, trackId: null, confidence: null }],
    };
    let success = false;
    const task = pendingSave.current
      .catch(() => {})
      .then(async () => {
        if (persistenceAbort.current.signal.aborted) return;
        if (mounted.current) {
          setSaving(true);
          setSaveError("");
        }
        try {
          if (!persisted.current) {
            if (!clip.input)
              throw new Error("The original video is unavailable. Choose it again.");
            await replays.save(
              clip.id,
              clip.input,
              analysis,
              persistenceAbort.current.signal,
            );
            persisted.current = true;
          }
          await replays.update(clip.id, snapshot, persistenceAbort.current.signal);
          success = true;
          if (mounted.current) {
            onSaved();
            setDirty(latestReport.current !== snapshot);
          }
        } catch (e) {
          if (mounted.current) {
            setDirty(true);
            setSaveError(
              e instanceof Error
                ? e.message
                : "Could not save this replay. Free device space and retry.",
            );
          }
        } finally {
          if (mounted.current) setSaving(false);
        }
      });
    pendingSave.current = task;
    await task;
    return success;
  }
  async function close() {
    player.pause();
    poseAbort.current?.abort();
    setExitBusy(true);
    const saved = await flushReport();
    setExitBusy(false);
    if (saved) onClose();
    else setExitPrompt(true);
  }
  function flushReport() {
    return saveLatest(
      () => latestReport.current,
      save,
      () => !mounted.current || persistenceAbort.current.signal.aborted,
    );
  }
  useEffect(() => {
    beforeReplace.current = async () => {
      player.pause();
      poseAbort.current?.abort();
      const saved = await flushReport();
      if (!saved && mounted.current) setExitPrompt(true);
      return saved;
    };
    return () => {
      beforeReplace.current = null;
    };
  });
  async function discard() {
    const message = "Delete this video and its report from this device?";
    const action = async () => {
      persistenceAbort.current.abort();
      poseAbort.current?.abort();
      await pendingSave.current;
      try {
        await replays.remove(clip.id);
        onClose();
      } catch (e) {
        persistenceAbort.current = new AbortController();
        setSaveError(e instanceof Error ? e.message : "Could not delete this replay.");
      }
    };
    if (Platform.OS === "web") {
      if (window.confirm(statusCopy(message))) await action();
    } else
      Alert.alert(copy("Discard replay?"), statusCopy(message), [
        { text: copy("Cancel"), style: "cancel" },
        { text: copy("Discard"), style: "destructive", onPress: () => void action() },
      ]);
  }
  const metadataIssue = loaded
    ? replayMetadataIssue(duration, dimensions.width, dimensions.height)
    : "";
  const usable = loaded && !metadataIssue;
  useEffect(() => {
    if (usable) {
      setDirty(true);
      void save();
    }
  }, [
    usable,
    dimensions.width,
    dimensions.height,
    duration,
    pose,
    technique,
    measurement,
    kickingFoot,
    showPose,
    showLabels,
  ]);
  const togglePlayback = () => {
    if (playing) player.pause();
    else {
      if (duration > 0 && time >= duration - 0.1) player.seekBy(-player.currentTime);
      player.play();
    }
  };
  const playbackLabel = playing
    ? "Pause"
    : duration > 0 && time >= duration - 0.1
      ? "Replay"
      : "Play";
  return (
    <View style={{ gap: 12 }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={copy("Close analysis")}
          disabled={exitBusy}
          onPress={() => void close()}
          style={styles.quietAction}
        >
          <X size={18} strokeWidth={1.5} color={C.ink} />
        </ScalePressable>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={copy("Discard replay")}
          onPress={() => void discard()}
          style={styles.quietAction}
        >
          <Text style={[s.small, { color: C.danger }]}>{copy("Discard")}</Text>
        </ScalePressable>
      </View>
      <Modal
        visible={transferNotice}
        transparent
        animationType="none"
        onRequestClose={cancelTransfer}
      >
        <View style={[styles.transferShade, modalInsets]}>
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={cancelTransfer}
            style={[styles.transferSheet, { backgroundColor: C.bg }]}
          >
            <ScrollView contentContainerStyle={{ gap: 16 }}>
              <Text accessibilityRole="header" style={s.h2}>
                {copy("Send this video for analysis?")}
              </Text>
              {HOSTED_ANALYSIS_CONFIG ? (
                <Text style={s.body}>
                  {copy(
                    "Firebase uses an anonymous ID and app verification to authorize the request.",
                  )}
                </Text>
              ) : null}
              <Text style={s.body}>
                {HOSTED_ANALYSIS_CONFIG
                  ? copy(
                      "Your selected video, including any recorded audio, goes to Breakaway’s Google Cloud service for body tracking. For AI technique feedback, up to 40 reduced-size frames and their timestamps go to Google Gemini. Audio is not sent to Gemini.",
                    )
                  : copy(
                      "Your selected video, including any recorded audio, goes to your connected analysis computer for body tracking. When AI technique review is available, up to 40 reduced-size frames and their timestamps go to Google Gemini. Audio is not sent to Gemini.",
                    )}
              </Text>
              <Text style={s.small}>
                {copy("You may be asked to choose a player before the upload.")}
              </Text>
              <Text style={s.body}>
                {copy(
                  "If you choose a player, the selection coordinates and a video fingerprint are also sent. Your profile and training history are not included. Only send footage you have permission to share.",
                )}
              </Text>
              <Button
                label={copy("Send video & analyze")}
                disabled={!usable || poseBusy || picking || !focused}
                onPress={() => void approveTransfer()}
              />
              <Button
                label={copy("Keep video local")}
                kind="secondary"
                onPress={cancelTransfer}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal
        visible={exitPrompt}
        transparent
        animationType="none"
        onRequestClose={() => setExitPrompt(false)}
      >
        <View style={[styles.transferShade, modalInsets]}>
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={() => setExitPrompt(false)}
            style={[styles.transferSheet, { backgroundColor: C.bg }]}
          >
            <ScrollView contentContainerStyle={{ gap: 12 }}>
              <Text accessibilityRole="header" style={s.h2}>
                {copy("Replay not saved")}
              </Text>
              <Text style={s.body}>
                {statusCopy(saveError) ||
                  copy("Keep this video open to retry saving, or discard it.")}
              </Text>
              <Button
                label={copy("Retry save and close")}
                disabled={exitBusy}
                onPress={() => void close()}
              />
              <Button
                label={copy("Discard replay")}
                kind="secondary"
                onPress={() => void discard()}
              />
              <Button
                label={copy("Cancel")}
                kind="secondary"
                onPress={() => setExitPrompt(false)}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
      <View
        onLayout={({ nativeEvent }) => {
          const width = nativeEvent.layout.width;
          if (width > 0)
            setVideoWidth((previous) => (previous === width ? previous : width));
        }}
        style={styles.videoStage}
      >
        <View style={[styles.video, previewSize]}>
          <VideoView
            player={player}
            nativeControls={false}
            contentFit={previewFit}
            surfaceType="textureView"
            style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
          />
          {targetEnabled && targetEditing ? (
            <ShotTargetTapOverlay
              source={dimensions}
              viewport={previewSize}
              fit={previewFit}
              point={targetDraft?.point ?? null}
              onPoint={(point) => {
                player.pause();
                if (targetHash.current)
                  setTargetDraft({
                    version: 1,
                    sourceSha256: targetHash.current,
                    timestampSeconds: Math.max(0, player.currentTime),
                    point,
                  });
              }}
            />
          ) : null}
          {pose && showPose && !targetEditing ? (
            <ShotPoseOverlay
              pose={pose}
              time={time}
              labels={showLabels}
              kickingFoot={kickingFoot}
              contentFit={previewFit}
              viewportSize={previewSize}
            />
          ) : null}
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={
              previewFit === "cover" ? copy("Show full video") : copy("Fill frame")
            }
            accessibilityHint={
              previewFit === "cover"
                ? copy("Fit the entire video without cropping.")
                : copy("Enlarge the preview by cropping its edges.")
            }
            onPress={() =>
              setPreviewFit((current) => (current === "cover" ? "contain" : "cover"))
            }
            style={({ pressed }) => [styles.previewFit, { opacity: pressed ? 0.75 : 1 }]}
          >
            {previewFit === "cover" ? (
              <Maximize size={18} strokeWidth={1.5} color="#FFFFFF" aria-hidden={true} />
            ) : (
              <Minimize size={18} strokeWidth={1.5} color="#FFFFFF" aria-hidden={true} />
            )}
            <Text style={styles.previewFitLabel}>
              {previewFit === "cover" ? copy("Fit") : copy("Fill")}
            </Text>
          </ScalePressable>
        </View>
      </View>
      {targetEnabled || targetSelection ? (
        <ShotTargetSelection
          available={targetEnabled}
          selection={targetEditing ? targetDraft : targetSelection}
          editing={targetEditing}
          busy={targetHashBusy}
          error={statusCopy(targetError)}
          disabled={!usable || poseBusy || techniqueBusy || picking || !focused}
          onStart={() => void beginTargetSelection()}
          onCancel={() => {
            setTargetEditing(false);
            setTargetDraft(null);
          }}
          onClear={clearTargetSelection}
          onConfirm={() => {
            if (!targetDraft) return;
            const selected = targetDraft;
            setTargetSelection(selected);
            setTargetEditing(false);
            setPose(null);
            setTechnique(null);
            setPoseError("");
            setTechniqueError("");
            requestAnalysis(selected);
          }}
        />
      ) : null}
      {videoError ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {statusCopy(videoError)}
        </Text>
      ) : null}
      {(!loaded || duration <= 0) && !videoError ? (
        <Text style={s.small}>{copy("Loading video…")}</Text>
      ) : null}
      {metadataIssue ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {statusCopy(metadataIssue)}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="adjustable"
        {...(Platform.OS === "web"
          ? {
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, duration),
              "aria-valuenow": Math.max(0, Math.min(time, Math.max(0, duration))),
              "aria-valuetext": format(
                "{0} of {1} seconds",
                time.toFixed(1),
                duration.toFixed(1),
              ),
              onKeyDown: (
                event: Parameters<NonNullable<PressableProps["onKeyDown"]>>[0],
              ) => {
                const target = keyboardClipSeek(
                  event.nativeEvent.key,
                  player.currentTime,
                  duration,
                  usable,
                );
                if (target !== null) {
                  event.preventDefault();
                  seek(target);
                }
              },
            }
          : {})}
        accessibilityLabel={copy("Video position")}
        accessibilityValue={{
          min: 0,
          max: Math.max(0, duration),
          now: Math.min(time, Math.max(0, duration)),
          text: format("{0} of {1} seconds", time.toFixed(1), duration.toFixed(1)),
        }}
        accessibilityActions={[
          { name: "increment", label: copy("Forward one second") },
          { name: "decrement", label: copy("Back one second") },
        ]}
        onAccessibilityAction={(event) =>
          seek(time + (event.nativeEvent.actionName === "increment" ? 1 : -1))
        }
        disabled={!usable}
        onLayout={(event) => {
          timelineWidth.current = event.nativeEvent.layout.width;
        }}
        // React Native Web's onPress receives a MouseEvent without locationX.
        // onPressIn receives the normalized responder coordinates on both platforms.
        onPressIn={(event) => {
          const x = event.nativeEvent.locationX;
          timelinePressX.current = Number.isFinite(x) ? x : null;
        }}
        onPress={(event) => {
          const x = timelinePressX.current ?? event.nativeEvent.locationX;
          timelinePressX.current = null;
          if (Number.isFinite(x) && timelineWidth.current > 0)
            seek(
              (Math.max(0, Math.min(timelineWidth.current, x)) / timelineWidth.current) *
                duration,
            );
        }}
        style={styles.timeline}
      >
        <View
          pointerEvents="none"
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: C.lineStrong,
          }}
        >
          <View
            style={{
              height: 6,
              width: `${duration > 0 ? Math.max(0, Math.min(100, (time / duration) * 100)) : 0}%`,
              backgroundColor: C.green,
              borderRadius: 3,
            }}
          />
          <View
            style={[
              styles.timelineThumb,
              {
                left: `${duration > 0 ? Math.max(0, Math.min(100, (time / duration) * 100)) : 0}%`,
                backgroundColor: C.green,
                borderColor: C.bg,
              },
            ]}
          />
        </View>
        <Text
          pointerEvents="none"
          style={[s.small, { textAlign: "right", fontVariant: ["tabular-nums"] }]}
        >
          {duration > 0
            ? `${time.toFixed(1)}s / ${duration.toFixed(1)}s`
            : copy("Loading video position…")}
        </Text>
      </Pressable>
      <View style={styles.transportRow}>
        <View style={styles.transportGroup}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={copy("Step back 0.04 seconds")}
            disabled={!usable}
            onPress={() => seek(time - 0.04)}
            style={({ pressed }) => [
              styles.iconControl,
              { opacity: !usable ? 0.35 : pressed ? 0.65 : 1 },
            ]}
          >
            <StepBack size={18} strokeWidth={1.5} color={C.ink} />
          </ScalePressable>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={statusCopy(playbackLabel)}
            disabled={!usable}
            onPress={togglePlayback}
            style={({ pressed }) => [
              styles.playControl,
              {
                backgroundColor: C.soft,
                borderColor: C.lineStrong,
                opacity: !usable ? 0.35 : pressed ? 0.7 : 1,
              },
            ]}
          >
            {playing ? (
              <Pause size={18} color={C.ink} strokeWidth={1.5} />
            ) : (
              <Play size={18} color={C.ink} strokeWidth={1.5} />
            )}
          </ScalePressable>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={copy("Step forward 0.04 seconds")}
            disabled={!usable}
            onPress={() => seek(time + 0.04)}
            style={({ pressed }) => [
              styles.iconControl,
              { opacity: !usable ? 0.35 : pressed ? 0.65 : 1 },
            ]}
          >
            <StepForward size={18} strokeWidth={1.5} color={C.ink} />
          </ScalePressable>
        </View>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={format("Playback speed {0} times. Change speed.", speed)}
          disabled={!usable}
          onPress={() => {
            const next = speed === 0.5 ? 1 : speed === 1 ? 2 : 0.5;
            player.playbackRate = next;
            setSpeed(next);
          }}
          style={({ pressed }) => [
            styles.speedControl,
            { backgroundColor: C.soft, opacity: !usable ? 0.35 : pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[s.h3, { color: C.ink, fontVariant: ["tabular-nums"] }]}>
            {speed}×
          </Text>
        </ScalePressable>
      </View>
      <View style={[styles.summaryRow, { borderBottomColor: C.line }]}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={copy("Return to start of video")}
          disabled={!usable}
          onPress={() => seek(0)}
          style={styles.quietAction}
        >
          <RotateCcw size={18} strokeWidth={1.5} color={C.muted} />
          <Text style={s.small}>{copy("Restart")}</Text>
        </ScalePressable>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={
            clip.saved && !dirty ? copy("Saved on this device") : copy("Save replay")
          }
          accessibilityState={{ disabled: (clip.saved && !dirty) || saving || !usable }}
          disabled={(clip.saved && !dirty) || saving || !usable}
          onPress={() => void save()}
          style={({ pressed }) => [styles.quietAction, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Bookmark
            size={18}
            strokeWidth={1.5}
            color={clip.saved && !dirty ? C.green : C.ink}
            fill={clip.saved && !dirty ? C.green : "transparent"}
          />
          <Text style={[s.small, { color: C.ink }]}>
            {saving
              ? copy("Saving…")
              : clip.saved && !dirty
                ? copy("Saved")
                : saveError
                  ? copy("Retry save")
                  : copy("Save replay")}
          </Text>
        </ScalePressable>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={copy("Replace video")}
          accessibilityState={{ expanded: replacing }}
          disabled={picking || exitBusy}
          onPress={() => {
            player.pause();
            if (replacing) setReplacing(false);
            else {
              poseAbort.current?.abort();
              setExitBusy(true);
              void flushReport().then((saved) => {
                setExitBusy(false);
                if (saved) setReplacing(true);
                else setExitPrompt(true);
              });
            }
          }}
          style={({ pressed }) => [
            styles.quietAction,
            { opacity: picking ? 0.4 : pressed ? 0.6 : 1 },
          ]}
        >
          <ArrowLeftRight size={18} strokeWidth={1.5} color={C.muted} />
          <Text style={s.small}>{copy("Replace")}</Text>
        </ScalePressable>
      </View>
      {clip.saved ? <ReplayTakeaway key={clip.id} id={clip.id} /> : null}
      <View
        style={[
          styles.metrics,
          { borderColor: C.line },
          stackedMetrics && styles.metricsStacked,
        ]}
      >
        <ShotSpeed
          key={clip.id}
          duration={duration}
          measurement={measurement}
          onChange={setMeasurement}
          usable={usable}
          kickingFoot={kickingFoot}
          markTime={() => {
            player.pause();
            return player.currentTime;
          }}
        />
        <View
          style={[
            styles.techniqueInline,
            { borderColor: C.line },
            stackedMetrics && styles.techniqueStacked,
          ]}
        >
          <ShotTechnique
            review={technique}
            busy={techniqueBusy}
            error={techniqueError}
            connectionRequired={techniqueConnectionRequired}
            retryDisabled={clipBlocked || poseBusy || !usable || picking || !focused}
            onRetry={() => requestAnalysis()}
            onSeek={seek}
          />
        </View>
      </View>
      <ShotTargetEvidence
        association={pose?.targetAssociation ?? technique?.targetAssociation}
        regions={technique?.bodyRegions}
        time={time}
        onSeek={seek}
      />
      <ShotEvidence review={technique} duration={duration} onSeek={seek} />
      <ShotPracticeOptions review={technique} duration={duration} onSeek={seek} />
      <View style={{ gap: 12 }}>
        {poseBusy ? (
          <View style={styles.transportRow}>
            <Text accessibilityLiveRegion="polite" style={s.h3}>
              {copy("Tracking movement…")}
            </Text>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={copy("Cancel body tracking")}
              onPress={() => poseAbort.current?.abort()}
              style={styles.quietAction}
            >
              <Text style={[s.small, { color: C.ink }]}>{copy("Cancel")}</Text>
            </ScalePressable>
          </View>
        ) : poseError ? (
          <>
            <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
              {statusCopy(poseError)}
            </Text>
            {!clipBlocked && (
              <Button
                label={copy("Retry body tracking")}
                kind="secondary"
                disabled={!usable}
                onPress={() => requestAnalysis()}
              />
            )}
          </>
        ) : !pose ? (
          <>
            <Text style={s.small}>
              {copy(
                "Analysis is optional. Review and save this video on your device, or review sharing before sending it.",
              )}
            </Text>
            <Button
              label={copy("Analyze movement")}
              kind="lime"
              disabled={!usable}
              onPress={() => requestAnalysis()}
            />
          </>
        ) : (
          <Text style={s.small}>{copy("Body tracking ready")}</Text>
        )}
      </View>
      {replacing ? replacementActions : null}
      {saveError ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {statusCopy(saveError)}
        </Text>
      ) : null}
      {pose ? (
        <Disclosure label={copy("Tracking options")}>
          <Text style={s.small}>
            {copy(
              "Estimated 2D landmarks. Track again processes this clip and may send frames to Gemini. Results are saved with this replay.",
            )}
          </Text>
          <Button
            label={copy("Track again")}
            kind="secondary"
            disabled={!usable || poseBusy}
            onPress={() => requestAnalysis()}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <TrackingChip
              label={copy("Body lines")}
              selected={showPose}
              onPress={() => setShowPose(!showPose)}
            />
            <TrackingChip
              label={copy("Labels")}
              selected={showLabels}
              onPress={() => setShowLabels(!showLabels)}
            />
          </View>
          {showLabels ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <Text style={s.small}>{copy("Kicking foot")}</Text>
              <TrackingChip
                label={copy("Left")}
                selected={kickingFoot === "left"}
                onPress={() => setKickingFoot("left")}
              />
              <TrackingChip
                label={copy("Right")}
                selected={kickingFoot === "right"}
                onPress={() => setKickingFoot("right")}
              />
            </View>
          ) : null}
          {showPose && !shotPoseAt(pose, time) ? (
            <Text style={s.small}>{copy("No nearby body sample at this moment.")}</Text>
          ) : null}
        </Disclosure>
      ) : null}
    </View>
  );
}

function TrackingChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      {...(Platform.OS === "web" ? { "aria-pressed": selected } : {})}
      onPress={() => {
        haptic("selection");
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: selected ? C.green : C.white,
        borderWidth: 1,
        borderColor: selected ? C.green : C.lineStrong,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        style={[
          s.small,
          { fontFamily: "Archivo_500Medium", color: selected ? C.onPrimary : C.ink },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  transferShade: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(0,0,0,.5)",
  },
  transferSheet: {
    padding: 24,
    borderRadius: 16,
    maxHeight: "100%",
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  metrics: {
    marginTop: 0,
    marginBottom: 0,
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 16,
  },
  metricsStacked: { flexDirection: "column" },
  techniqueInline: {
    flex: 1,
    minWidth: 0,
    borderLeftWidth: StyleSheet.hairlineWidth,
    paddingLeft: 16,
  },
  techniqueStacked: {
    borderLeftWidth: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingLeft: 0,
  },
  captureStage: {
    width: "100%",
    aspectRatio: 1.25,
    maxHeight: 320,
    minHeight: 200,
    borderRadius: 16,
    padding: 32,
    gap: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  frameCorner: { position: "absolute", width: 24, height: 24 },
  topLeft: { top: 16, left: 16, borderTopWidth: 2, borderLeftWidth: 2 },
  topRight: { top: 16, right: 16, borderTopWidth: 2, borderRightWidth: 2 },
  bottomLeft: { bottom: 16, left: 16, borderBottomWidth: 2, borderLeftWidth: 2 },
  bottomRight: { bottom: 16, right: 16, borderBottomWidth: 2, borderRightWidth: 2 },
  captureActions: { gap: 12 },
  captureButtons: { flexDirection: "row", gap: 12 },
  captureButtonsStacked: { flexDirection: "column" },
  captureButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingHorizontal: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  captureButtonLabel: {
    fontFamily: "Archivo_500Medium",
    fontSize: 15,
    lineHeight: 22,
    flexShrink: 1,
  },
  historyRow: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1 },
  historyOpen: {
    flex: 1,
    minHeight: 72,
    paddingVertical: 12,
    gap: 4,
    justifyContent: "center",
  },
  delete: { minWidth: 56, minHeight: 48, alignItems: "center", justifyContent: "center" },
  videoStage: { width: "100%", alignItems: "center" },
  video: {
    backgroundColor: "#000000",
    borderRadius: 16,
    overflow: "hidden",
  },
  previewFit: {
    position: "absolute",
    top: 8,
    right: 8,
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    flexDirection: "row",
    gap: 8,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
  },
  previewFitLabel: {
    fontFamily: "Archivo_500Medium",
    fontSize: 15,
    color: "#FFFFFF",
  },
  timeline: { minHeight: 48, justifyContent: "center", gap: 12 },
  timelineThumb: {
    position: "absolute",
    top: -5,
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    borderWidth: 2,
  },
  transportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  transportGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconControl: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  playControl: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  speedControl: {
    minWidth: 56,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    paddingBottom: 12,
  },
  quietAction: {
    minHeight: 48,
    minWidth: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 4,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingVertical: 4,
  },
});
