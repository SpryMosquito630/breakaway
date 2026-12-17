import { usePlayerAiAccount } from "../coachAi/playerAccount";
import { aiAccountCopy } from "../i18n/aiAccount";
import { systemFontFamily } from "../theme/typography";
import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useMemo, useRef, useState } from "react";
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
  Ellipsis,
  Camera,
  ArrowLeft,
  Pause,
  Play,
  Upload,
} from "lucide-react-native";
import { Button, IconButton, Page, useTheme } from "../components/ui";
import { ScalePressable } from "../components/usePressScale";
import { haptic } from "../utils/haptics";
import { ReplayAnalysis } from "../domain/replay";
import { replays } from "../replays/storage";
import {
  bodyTrackingDefaults,
  canStartBodyTracking,
  createShotTrackingStart,
} from "../domain/shotTracking";
import { createShotTransferGate } from "../domain/shotTransfer";
import { createClipUrlOwner } from "../domain/clipUrlOwner";
import { keyboardClipSeek } from "../domain/clipPlayback";
import type { PreviewFit } from "../domain/videoPreview";
import { shotVideoDisplaySize, type ShotVideoSize } from "../domain/shotVideoMetadata";
import {
  ShotTargetSelection,
  ShotTargetTapOverlay,
} from "../components/ShotTargetSelection";
import {
  targetSelectionAvailable,
  targetSelectionKey,
  type ShotTargetSelection as TargetSelection,
} from "../domain/shotTarget";
import {
  automaticShotUploadAllowed,
  shotDisclosureKey,
  shotReviewProvider,
} from "../domain/shotDisclosure";
import { ShotComparison } from "../components/ShotComparison";
import { ShotSharingNotice } from "../components/ShotSharingNotice";
import { ShotReplayLibrary } from "../components/ShotReplayLibrary";
import { ShotUploadCard, ShotFilmingTips } from "../components/ShotUploadCard";
import { AnalysisPanes, type AnalysisPane } from "../components/AnalysisPanes";
import { readAIUsage, type AIUsage } from "../coachAi/usage";
import { AnalysisProcessing } from "../components/AnalysisProcessing";
import {
  createAnalysisProgressFlow,
  type AnalysisProgressState,
} from "../domain/analysisProgress";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { ShotFeedback } from "../components/ShotFeedback";
import {
  validShotTechnique,
  gradedShotTechnique,
  SHOT_TECHNIQUE_UNGRADED_MESSAGE,
  type ShotTechnique as TechniqueReview,
} from "../domain/shotTechnique";
import { poseHasBody, poseMatchesVideo, validShotPose } from "../domain/shotPose";
import {
  clipForm,
  shotSourceHash,
  validateClipAsset,
  ClipValidationError,
  CLIP_LIMITS,
  discoverService,
  requestService,
  readServiceUsage,
  prepareShotReview,
  type JointResult,
  type ServiceState,
} from "../coachAi/service";
import { emptyShotSpeed } from "../domain/shotSpeed";
import type { ReplayReport } from "../replays/report";
import { replayMetadataIssue, replayPlaybackError } from "../replays/compatibility";
import { saveLatest } from "../replays/saveLatest";
import { ReplayInput, SavedReplay } from "../replays/repository";
import { reviewThenTrack, waitForShotTask } from "../coachAi/shotReviewPreparation";
import { ServiceError } from "../coachAi/serviceResponse";

type ShotApproval = {
  presentation: number;
  reviewAttempt: number;
  service: ServiceState;
  target: TargetSelection | null;
  key: string;
};

type Clip = {
  id: string;
  uri: string;
  input?: ReplayInput;
  width: number;
  height: number;
  duration: number;
  report?: ReplayReport;
  saved: boolean;
  uploadConsent?: "openai";
};

export function ShotAnalysis({ navigation }: { navigation?: any } = {}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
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
    navigation?.setOptions({
      title: copy(clip ? "Shot analysis" : "Analyze"),
      ...(!clip ? { headerLeft: undefined } : {}),
      headerRight: () =>
        clip ? null : (
          <IconButton
            label={copy("Settings")}
            icon={Settings2}
            onPress={() => navigation.navigate("Settings")}
          />
        ),
    });
  }, [navigation, locale, Boolean(clip)]);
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
            videoMaxDuration: CLIP_LIMITS.maxDurationSeconds,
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
      if (pickedDuration > CLIP_LIMITS.maxDurationMilliseconds / 1000) {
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
        uploadConsent: "openai",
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
    <View style={styles.captureButtons}>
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
              backgroundColor: camera ? "transparent" : C.lime,
              borderColor: camera ? C.lineStrong : C.lime,
              opacity: picking ? 0.4 : pressed ? 0.75 : 1,
            },
          ]}
        >
          <Icon
            size={22}
            color={camera ? C.ink : C.onLime}
            strokeWidth={1.5}
            aria-hidden={true}
          />
          <Text style={[styles.captureButtonLabel, { color: camera ? C.ink : C.onLime }]}>
            {picking ? copy("Opening…") : label}
          </Text>
        </ScalePressable>
      ))}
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
          <Page contentStyle={{ gap: 20, paddingTop: 12 }}>
            <ShotUploadCard>{pickerActions}</ShotUploadCard>
            <ShotFilmingTips />
            {errorPane === "new" ? errorMessage : null}
          </Page>
        }
        reports={
          <Page contentStyle={{ gap: 16, paddingTop: 4 }}>
            {history.length > 0 ? (
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={copy(
                  managingReports ? "Close report options" : "Report options",
                )}
                accessibilityState={{ expanded: managingReports }}
                onPress={() => {
                  haptic("selection");
                  setManagingReports((current) => !current);
                }}
                style={({ pressed }) => [
                  styles.reportOptions,
                  { backgroundColor: pressed ? C.soft : "transparent" },
                ]}
              >
                <Text style={[s.small, { color: C.ink, flexShrink: 1 }]}>
                  {copy(managingReports ? "Close report options" : "Report options")}
                </Text>
                {managingReports ? (
                  <X size={18} color={C.ink} strokeWidth={1.5} aria-hidden={true} />
                ) : (
                  <Ellipsis
                    size={18}
                    color={C.ink}
                    strokeWidth={1.5}
                    aria-hidden={true}
                  />
                )}
              </ScalePressable>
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
              manage={managingReports && history.length > 0}
              active={focused && pane === "reports" && !clip && !comparing}
              onOpen={(item) => void open(item)}
              onDelete={remove}
            />
            {!history.length ? (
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
            navigation={navigation}
            onSignIn={() => navigation?.navigate("SocialAccount")}
            picking={picking}
            onClose={(destination) => {
              replace(null);
              if (destination) setPane(destination);
            }}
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
  navigation,
  clip,
  picking,
  onSaved,
  onClose,
  beforeReplace,
  onSignIn,
}: {
  navigation?: any;
  beforeReplace: { current: (() => Promise<boolean>) | null };
  onClose: (destination?: AnalysisPane) => void;
  onSignIn?: () => void;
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
  const [foreground, setForeground] = useState(
    AppState.currentState !== "background" && AppState.currentState !== "inactive",
  );
  const interaction = useRef({ focused, picking, foreground });
  interaction.current = { focused, picking, foreground };
  const insets = useSafeAreaInsets();
  const modalInsets = {
    paddingTop: Math.max(24, insets.top + 16),
    paddingBottom: Math.max(24, insets.bottom + 16),
    paddingLeft: Math.max(24, insets.left + 16),
    paddingRight: Math.max(24, insets.right + 16),
  };
  const transferGate = useMemo(() => createShotTransferGate<ShotApproval>(), [clip.id]);
  const reducedMotion = useReducedMotion();
  const [processing, setProcessing] = useState<AnalysisProgressState | null>(null);
  const analysisRun = useRef(0);
  const approvalSequence = useRef(0);
  const reviewAttempt = useRef(0);
  const pendingApproval = useRef<{
    approval: ShotApproval;
    run: number;
    accountId: string | null;
    accountRevision: number;
  } | null>(null);
  const acceptedForRun = useRef(false);
  const reviewWorkSettled = useRef(false);
  const processingContext = useRef<{
    accountId: string | null;
    revision: number;
    target: string;
  } | null>(null);
  const processingFlow = useMemo(
    () => createAnalysisProgressFlow(setProcessing),
    [clip.id],
  );
  function dismissScoreReveal() {
    analysisRun.current++;
    pendingApproval.current = null;
    processingFlow.cancel();
    const pending = poseAbort.current;
    if (pending && !acceptedForRun.current) {
      setPoseError("Body tracking stopped. Your video is still available for review.");
      setTechniqueError("Review stopped. Your video is still available.");
    }
    poseAbort.current = null;
    pending?.abort();
    paidReviewActive.current = false;
    setPoseBusy(false);
    setTechniqueBusy(false);
  }
  // Capture entry intent once. Autosaving must never re-arm an opened report.
  const analysisStart = useMemo(() => createShotTrackingStart(!clip.saved), [clip.id]);
  const [transferNotice, setTransferNotice] = useState(false);
  const [sharingApproval, setSharingApproval] = useState<ShotApproval | null>(null);
  const sharingService = sharingApproval?.service ?? null;
  const [connectionBusy, setConnectionBusy] = useState(false);
  const connectionAbort = useRef<AbortController | null>(null);
  const [pose, setPose] = useState<JointResult | null>(clip.report?.pose ?? null);
  const [targetEnabled, setTargetEnabled] = useState(false);
  const [targetSelection, setTargetSelection] = useState<TargetSelection | null>(
    clip.report?.pose?.targetSelection ?? clip.report?.technique?.targetSelection ?? null,
  );
  const currentTarget = useRef(targetSelection);
  currentTarget.current = targetSelection;
  const [targetDraft, setTargetDraft] = useState<TargetSelection | null>(null);
  const [targetEditing, setTargetEditing] = useState(false);
  const [targetHashBusy, setTargetHashBusy] = useState(false);
  const [targetError, setTargetError] = useState("");
  const targetHash = useRef<string | null>(null);
  const [poseBusy, setPoseBusy] = useState(false);
  const [poseError, setPoseError] = useState("");
  const [poseNeedsReplacement, setPoseNeedsReplacement] = useState(false);
  const [clipBlocked, setClipBlocked] = useState(false);
  const [technique, setTechnique] = useState<TechniqueReview | null>(
    clip.report?.technique ?? null,
  );
  const [techniqueBusy, setTechniqueBusy] = useState(false);
  const [techniqueError, setTechniqueError] = useState("");
  const [gradingNeedsClip, setGradingNeedsClip] = useState(false);
  const [gradingCanRetry, setGradingCanRetry] = useState(false);
  const [techniqueConnectionRequired, setTechniqueConnectionRequired] = useState(false);
  const [signInRequired, setSignInRequired] = useState(false);
  const playerAccount = usePlayerAiAccount();
  const accountText = aiAccountCopy(locale);
  const currentAccount = useRef({
    id: playerAccount.userId,
    revision: playerAccount.revision,
  });
  currentAccount.current = { id: playerAccount.userId, revision: playerAccount.revision };
  const previousAccount = useRef({
    id: playerAccount.userId,
    revision: playerAccount.revision,
  });
  const [usage, setUsage] = useState<AIUsage | null>(null);
  const usageService = useRef<ServiceState | null>(null);
  const usageConnection = useRef<string | null>(null);
  const usageAbort = useRef<AbortController | null>(null);
  const usageSequence = useRef(0);
  const paidReviewActive = useRef(false);
  const [showPose, setShowPose] = useState<boolean>(
    clip.report?.showPose ?? bodyTrackingDefaults.enabled,
  );
  const [showLabels, setShowLabels] = useState(clip.report?.showLabels ?? true);
  const [kickingFoot] = useState<"left" | "right" | null>(
    clip.report?.kickingFoot ?? null,
  );
  const [measurement] = useState(clip.report?.measurement ?? emptyShotSpeed());
  const [exitPrompt, setExitPrompt] = useState(false);
  const [exitBusy, setExitBusy] = useState(false);
  const exitDestination = useRef<AnalysisPane | undefined>(undefined);
  const persistenceAbort = useRef(new AbortController());
  const pendingSave = useRef<Promise<void>>(Promise.resolve());
  const persisted = useRef(clip.saved);
  const persistedReport = useRef<ReplayReport | null>(clip.report ?? null);
  const [, setDirty] = useState(false);
  useEffect(() => replays.retain(clip.id), [clip.id]);
  const poseAbort = useRef<AbortController | null>(null);
  const operationId = useRef(createHostedOperationIds(randomUUID));
  const [playing, setPlaying] = useState(false);

  const { width: windowWidth } = useWindowDimensions();
  const [videoWidth, setVideoWidth] = useState(0);
  const previewFit: PreviewFit = "contain";
  const [time, setTime] = useState(0);
  // The mounted player is authoritative; picker duration units differ by platform.
  const [duration, setDuration] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [dimensions, setDimensions] = useState({
    width: clip.width > 0 ? clip.width : 16,
    height: clip.height > 0 ? clip.height : 9,
  });
  // Preview-only framing; analysis and saved clips always use the full source.
  const previewWidth = videoWidth || Math.max(1, windowWidth - 40);
  const previewSize = { width: previewWidth, height: (previewWidth * 9) / 16 };
  const timelineWidth = useRef(1);
  const timelinePressX = useRef<number | null>(null);
  const [videoError, setVideoError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [, setSaving] = useState(false);
  const mounted = useRef(true);

  // This screen owns one player for the selected clip; avoid source replacement
  // during ordinary review renders (including body-overlay updates).
  const player = useMemo(() => {
    const p = createVideoPlayer(clip.uri);
    p.loop = false;
    p.muted = true;
    p.playbackRate = 1;
    return p;
  }, [clip.uri]);
  useEffect(() => {
    mounted.current = true;
    setPoseNeedsReplacement(false);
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
      const active = state === "active";
      interaction.current.foreground = active;
      setForeground(active);
      if (!active) {
        dismissScoreReveal();
        player.pause();
        transferGate.cancel();
        setTransferNotice(false);
        poseAbort.current?.abort();
        connectionAbort.current?.abort();
      }
    });
    if (player.status === "readyToPlay") {
      setLoaded(true);
      readMetadata();
    }
    return () => {
      mounted.current = false;
      analysisRun.current++;
      pendingApproval.current = null;
      processingFlow.dispose();
      load.remove();
      status.remove();
      tick.remove();
      play.remove();
      background.remove();
      // A queued local save owns its immutable clip/report snapshot. Ordinary
      // navigation must let it finish; only an explicit discard cancels it.
      poseAbort.current?.abort();
      connectionAbort.current?.abort();
      player.pause();
      player.timeUpdateEventInterval = 0;
      player.release();
    };
  }, [player]);
  useEffect(() => {
    if (!focused || picking) player.pause();
  }, [focused, picking, player]);
  useEffect(() => {
    if (!focused || picking || !foreground) {
      dismissScoreReveal();
      transferGate.cancel();
      setTransferNotice(false);
      poseAbort.current?.abort();
      connectionAbort.current?.abort();
    }
  }, [focused, picking, foreground, transferGate]);
  useEffect(() => {
    transferGate.activate();
    return () => transferGate.dispose();
  }, [transferGate]);

  function canInteract() {
    const current = interaction.current;
    return mounted.current && current.focused && current.foreground && !current.picking;
  }
  useEffect(() => {
    const previous = previousAccount.current;
    previousAccount.current = {
      id: playerAccount.userId,
      revision: playerAccount.revision,
    };
    if (playerAccount.userId) setSignInRequired(false);
    if (
      previous.id === playerAccount.userId &&
      previous.revision === playerAccount.revision
    )
      return;
    usageAbort.current?.abort();
    poseAbort.current?.abort();
    connectionAbort.current?.abort();
    dismissScoreReveal();
    usageSequence.current++;
    setUsage(null);
    usageConnection.current = null;
    usageService.current = null;
    transferGate.cancel();
    setTransferNotice(false);
    setSharingApproval(null);
    paidReviewActive.current = false;
    setSignInRequired(!playerAccount.userId);
    setTechniqueConnectionRequired(false);
    setTechniqueError(
      playerAccount.userId ? accountText.changed : accountText.analysisRequired,
    );
  }, [playerAccount.userId, playerAccount.revision]);
  async function refreshUsage(service: ServiceState, key: string) {
    if (paidReviewActive.current) return;
    usageAbort.current?.abort();
    const controller = new AbortController();
    usageAbort.current = controller;
    const usageTicket = ++usageSequence.current;
    try {
      const value = await readServiceUsage(service, controller.signal);
      if (
        value &&
        canInteract() &&
        !controller.signal.aborted &&
        usageConnection.current === key &&
        usageTicket === usageSequence.current
      )
        setUsage(value);
    } catch {
      /* Optional counters cannot prevent review or ordinary tracking. */
    }
  }
  useEffect(() => {
    setUsage(null);
    if (focused && foreground && usageService.current && usageConnection.current)
      void refreshUsage(usageService.current, usageConnection.current);
    return () => usageAbort.current?.abort();
  }, [focused, foreground, clip.id]);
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
    if (poseAbort.current || targetHashBusy || !available || !canInteract()) return;
    transferGate.cancel();
    setTransferNotice(false);
    player.pause();
    setTargetError("");
    setTargetHashBusy(true);
    try {
      const hash = await shotSourceHash(sourceAsset());
      if (!canInteract()) return;
      targetHash.current = hash;
      setTargetDraft({
        version: 1,
        sourceSha256: hash,
        timestampSeconds: Math.max(0, player.currentTime),
        point: { x: 0.5, y: 0.5 },
      });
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
    dismissScoreReveal();
    transferGate.cancel();
    setTransferNotice(false);
    connectionAbort.current?.abort();
    poseAbort.current?.abort();
    currentTarget.current = null;
    setTargetSelection(null);
    setGradingNeedsClip(false);
    setGradingCanRetry(false);
    setTargetDraft(null);
    setTargetEditing(false);
    setTargetError("");
    setPose(null);
    setTechnique(null);
    setPoseError("");
    setPoseNeedsReplacement(false);
    setTechniqueError("");
  }
  function cancelTransfer() {
    pendingApproval.current = null;
    transferGate.cancel();
    setTransferNotice(false);
  }
  function requestFreshReview() {
    // Fence repeated taps before rendering, consent, and active paid preparation.
    // An already settled review may still have optional tracking to cancel.
    if (
      !usable ||
      !canInteract() ||
      clipBlocked ||
      poseNeedsReplacement ||
      targetEditing ||
      targetHashBusy ||
      connectionAbort.current ||
      pendingApproval.current ||
      transferGate.hasPending() ||
      (poseAbort.current && !reviewWorkSettled.current)
    )
      return;
    reviewAttempt.current++;
    dismissScoreReveal();
    if (!gradedShotTechnique(technique, duration)) setTechnique(null);
    void requestAnalysis(targetSelection, true);
  }
  async function requestAnalysis(
    selectedTarget: TargetSelection | null = targetSelection,
    freshReview = false,
  ) {
    if (
      !usable ||
      pendingApproval.current ||
      transferGate.hasPending() ||
      poseAbort.current ||
      connectionAbort.current ||
      clipBlocked ||
      poseNeedsReplacement ||
      (!freshReview &&
        (gradingNeedsClip ||
          gradingCanRetry ||
          (validShotTechnique(technique, duration) &&
            !gradedShotTechnique(technique, duration)))) ||
      !canInteract()
    )
      return;
    analysisStart.manual();
    setGradingNeedsClip(false);
    setGradingCanRetry(false);
    player.pause();
    transferGate.cancel();
    setTransferNotice(false);
    setPoseError("");
    const abort = new AbortController();
    connectionAbort.current = abort;
    setConnectionBusy(true);
    const timeout = setTimeout(() => abort.abort(), 10000);
    try {
      // Health metadata only. No video, frames or profile leave the device here.
      const service = await waitForShotTask(abort.signal, () =>
        discoverService(abort.signal),
      );
      if (abort.signal.aborted || !canInteract()) return;
      if (!service?.jointViewAvailable)
        throw new Error(
          "Body tracking is unavailable right now. You can still review and save your video.",
        );
      setTargetEnabled(targetSelectionAvailable(service));
      if (!selectedTarget && targetSelectionAvailable(service)) {
        await beginTargetSelection(true);
        return;
      }
      if (selectedTarget && !targetSelectionAvailable(service))
        throw new Error(
          "Player selection is unavailable on this connection. Clear the selection to review without a chosen player.",
        );
      const offer = {
        presentation: ++approvalSequence.current,
        reviewAttempt: reviewAttempt.current,
        service,
        target: selectedTarget,
        key: shotDisclosureKey(service, selectedTarget),
      };
      if (automaticShotUploadAllowed(service, clip.uploadConsent)) {
        // The capture action already disclosed this destination and authorized
        // this clip. Release the metadata check before starting the full request.
        clearTimeout(timeout);
        if (connectionAbort.current === abort) connectionAbort.current = null;
        setConnectionBusy(false);
        await analyzeBody(offer);
      } else {
        setSharingApproval(offer);
        transferGate.request(offer);
        setTransferNotice(true);
      }
    } catch (error) {
      if (mounted.current)
        setPoseError(
          abort.signal.aborted
            ? "Review stopped. Your video is still available."
            : error instanceof Error
              ? error.message
              : "Body tracking could not finish. Try again.",
        );
    } finally {
      clearTimeout(timeout);
      if (connectionAbort.current === abort) connectionAbort.current = null;
      if (mounted.current) setConnectionBusy(false);
    }
  }
  async function approveTransfer(expected: ShotApproval | null): Promise<void> {
    if (!expected) return;
    await transferGate.approve(async (approval) => {
      if (Platform.OS === "ios") {
        // iOS cannot present a second native modal while this one is dismissing.
        // Keep the consumed approval scoped until this exact presentation closes.
        pendingApproval.current = {
          approval,
          run: analysisRun.current,
          accountId: currentAccount.current.id,
          accountRevision: currentAccount.current.revision,
        };
        setTransferNotice(false);
        return;
      }
      setTransferNotice(false);
      await analyzeBody(approval);
    }, expected);
  }
  function sharingDismissed(expected: ShotApproval | null) {
    const pending = pendingApproval.current;
    if (!pending || pending.approval !== expected) return;
    pendingApproval.current = null;
    if (
      !canInteract() ||
      pending.run !== analysisRun.current ||
      pending.accountId !== currentAccount.current.id ||
      pending.accountRevision !== currentAccount.current.revision ||
      targetSelectionKey(expected?.target) !== targetSelectionKey(currentTarget.current)
    )
      return;
    void analyzeBody(pending.approval);
  }
  async function analyzeBody(approval: ShotApproval): Promise<void> {
    const selectedTarget = approval.target;
    if (
      !canStartBodyTracking({
        usable,
        busy: !!poseAbort.current,
      })
    )
      return;
    if (clipBlocked || !canInteract()) return;
    dismissScoreReveal();
    acceptedForRun.current = false;
    reviewWorkSettled.current = false;
    const abort = new AbortController();
    poseAbort.current = abort;
    const accountAtStart = { id: playerAccount.userId, revision: playerAccount.revision };
    const run = ++analysisRun.current;
    processingContext.current = {
      accountId: accountAtStart.id,
      revision: accountAtStart.revision,
      target: targetSelectionKey(selectedTarget),
    };
    const ownsRun = () =>
      analysisRun.current === run &&
      accountAtStart.id === currentAccount.current.id &&
      accountAtStart.revision === currentAccount.current.revision &&
      targetSelectionKey(selectedTarget) === targetSelectionKey(currentTarget.current);
    const currentRun = () => ownsRun() && canInteract() && !abort.signal.aborted;
    const progressTicket = processingFlow.begin({
      signal: abort.signal,
      isCurrent: currentRun,
    });
    setPoseBusy(true);
    setPoseError("");
    setPoseNeedsReplacement(false);
    setTechniqueError("");
    setTechniqueConnectionRequired(false);
    setTechniqueBusy(true);
    player.pause();
    const timeout = setTimeout(() => abort.abort(), 100000);
    const ensureActive = () => {
      if (!currentRun()) abort.abort();
      if (abort.signal.aborted) throw new Error("Body tracking cancelled.");
    };
    let choosePlayer = false;
    let reviewAccepted = false;
    try {
      const service = await waitForShotTask(abort.signal, () =>
        discoverService(abort.signal),
      );
      ensureActive();
      setTargetEnabled(targetSelectionAvailable(service));
      if (!selectedTarget && targetSelectionAvailable(service)) {
        // Changed capabilities require a local player choice and fresh disclosure.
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
      if (shotDisclosureKey(service, selectedTarget) !== approval.key) {
        const offer = {
          presentation: ++approvalSequence.current,
          reviewAttempt: approval.reviewAttempt,
          service,
          target: selectedTarget,
          key: shotDisclosureKey(service, selectedTarget),
        };
        setSharingApproval(offer);
        transferGate.request(offer);
        setTransferNotice(true);
        return;
      }
      ensureActive();
      const form = await waitForShotTask(abort.signal, () =>
        clipForm(sourceAsset(), undefined, selectedTarget ?? undefined),
      );
      ensureActive();
      processingFlow.videoReady(progressTicket);
      if (service.accountRequired) usageService.current = service;
      const preparation = shotReviewProvider(service)
        ? await prepareShotReview(service, abort.signal)
        : { status: "service_unavailable" as const };
      ensureActive();
      if (preparation.status !== "ready") {
        processingFlow.cancel(progressTicket);
        setTechniqueBusy(false);
        setSignInRequired(preparation.status === "account_required");
        setTechniqueConnectionRequired(preparation.status === "connection_required");
        setTechniqueError(
          preparation.status === "account_required"
            ? accountText.analysisRequired
            : service.accountRequired && preparation.status === "restore_failed"
              ? accountText.unavailable
              : preparation.status === "connection_required"
                ? service.hosted
                  ? "Your analysis connection expired. Retry technique review."
                  : "Open your connected preview link on this phone, then retry technique review. Body tracking can still finish."
                : preparation.status === "restore_failed"
                  ? "Your connection could not be restored. Open your connected preview link and retry. Body tracking can still finish."
                  : "Technique review is unavailable on this connection. Body tracking can still finish.",
        );
      }
      if (preparation.status === "ready") {
        const key = `${shotDisclosureKey(preparation.service, selectedTarget)}|pair:${preparation.service.chatPairStoreRevision ?? "account"}`;
        if (usageConnection.current !== key) setUsage(null);
        usageConnection.current = key;
        usageService.current = preparation.service;
        void refreshUsage(preparation.service, key);
      }
      const result = await reviewThenTrack<JointResult>({
        signal: abort.signal,
        review:
          preparation.status === "ready"
            ? async () => {
                ensureActive();
                paidReviewActive.current = true;
                usageSequence.current++;
                usageAbort.current?.abort();
                setUsage(null);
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
                    `${shotDisclosureKey(preparation.service, selectedTarget)}|pair:${preparation.service.chatPairStoreRevision ?? "account"}${approval.reviewAttempt > 0 ? `|attempt:${approval.reviewAttempt}` : ""}`,
                  ),
                  selectedTarget ?? undefined,
                );
                ensureActive();
                const reportedUsage = readAIUsage(review);
                if (reportedUsage) {
                  usageSequence.current++;
                  setUsage(reportedUsage);
                }
                if (!validShotTechnique(review, duration))
                  throw Error("The technique review could not be read. Try again.");
                if (!gradedShotTechnique(review, duration))
                  throw new ServiceError(
                    SHOT_TECHNIQUE_UNGRADED_MESSAGE,
                    "ungraded_review",
                  );
                if (review.source !== shotReviewProvider(service))
                  throw new Error(
                    "The feedback provider changed. Review sharing and try again.",
                  );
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
                const acceptedReport: ReplayReport = {
                  ...latestReport.current,
                  technique: review,
                  pose: review.pose ?? null,
                };
                latestReport.current = acceptedReport;
                // Queue the accepted result before revealing it or starting
                // optional tracking, even if navigation wins the next render.
                void save(acceptedReport);
                setPose(review.pose ?? null);
                setTechnique(review);
                reviewAccepted = true;
                acceptedForRun.current = true;
                // AI feedback is complete here. Optional body tracking must not
                // delay the reveal or turn an accepted grade into an AI failure.
                processingFlow.accept(progressTicket, review, duration);
                return review.pose ?? null;
              }
            : null,
        track: () => {
          ensureActive();
          return requestService<JointResult>(
            service,
            "pose",
            form,
            abort.signal,
            false,
            undefined,
            operationId.current(clip.id, "pose", targetSelectionKey(selectedTarget)),
            selectedTarget ?? undefined,
          );
        },
        onReviewError: (error) => {
          processingFlow.cancel(progressTicket);
          if (mounted.current && currentRun()) {
            setGradingNeedsClip(
              error instanceof ServiceError && error.code === "insufficient_evidence",
            );
            setGradingCanRetry(
              error instanceof ServiceError && error.code === "ungraded_review",
            );
            if (error instanceof ServiceError && error.usage) {
              usageSequence.current++;
              setUsage(error.usage);
            }
            const connectionRequired =
              error instanceof ServiceError &&
              ["pair_required", "auth_required", "unauthorized"].includes(
                error.code ?? "",
              );
            setSignInRequired(
              service.accountRequired === true &&
                error instanceof ServiceError &&
                error.code === "auth_required",
            );
            setTechniqueConnectionRequired(
              connectionRequired && !service.accountRequired,
            );
            setTechniqueError(
              service.accountRequired &&
                error instanceof ServiceError &&
                error.code === "auth_required"
                ? accountText.analysisRequired
                : service.accountRequired && connectionRequired
                  ? accountText.unavailable
                  : connectionRequired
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
          if (mounted.current && ownsRun()) {
            reviewWorkSettled.current = true;
            paidReviewActive.current = false;
            setTechniqueBusy(false);
          }
        },
      });
      ensureActive();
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
      if (!mounted.current || !ownsRun()) return;
      const wasAborted = abort.signal.aborted;
      const targetAmbiguous =
        !wasAborted && e instanceof ServiceError && e.code === "target_ambiguous";
      if (mounted.current) {
        setPoseNeedsReplacement(targetAmbiguous && !reviewAccepted);
        if (targetAmbiguous && !reviewAccepted) {
          // A failed optional overlay cannot revoke independently validated AI
          // feedback. Without an accepted review, retain the ambiguity recovery.
          dismissScoreReveal();
          setPose(null);
          setTechnique(null);
          setTechniqueError("");
          setTechniqueConnectionRequired(false);
        }
      }
      if (mounted.current && e instanceof ClipValidationError) {
        dismissScoreReveal();
        setClipBlocked(true);
        setTechniqueError("");
      }
      if (mounted.current && wasAborted) {
        dismissScoreReveal();
        if (!reviewAccepted)
          setTechniqueError("Review stopped. Your video is still available.");
      }
      if (mounted.current)
        setPoseError(
          wasAborted
            ? "Body tracking stopped. Your video is still available for review."
            : targetAmbiguous
              ? "More than one person is visible. Choose a clip with one whole person clearly visible."
              : e instanceof Error
                ? e.message
                : "Body tracking could not finish. Try again.",
        );
    } finally {
      clearTimeout(timeout);
      if (!reviewAccepted) processingFlow.cancel(progressTicket);
      const ownsNetwork = poseAbort.current === abort;
      if (ownsNetwork) poseAbort.current = null;
      if (mounted.current && ownsNetwork) {
        setPoseBusy(false);
        setTechniqueBusy(false);
      }
      if (
        mounted.current &&
        ownsRun() &&
        choosePlayer &&
        !abort.signal.aborted &&
        canInteract()
      )
        void beginTargetSelection(true);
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
  async function save(snapshot = latestReport.current): Promise<boolean> {
    if (!loaded || replayMetadataIssue(duration, dimensions.width, dimensions.height))
      return false;
    const saveSignal = persistenceAbort.current.signal;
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
        if (saveSignal.aborted) return;
        if (
          persisted.current &&
          JSON.stringify(persistedReport.current) === JSON.stringify(snapshot)
        ) {
          success = true;
          return;
        }
        if (mounted.current) {
          setSaving(true);
          setSaveError("");
        }
        try {
          if (!persisted.current) {
            if (!clip.input)
              throw new Error("The original video is unavailable. Choose it again.");
            await replays.save(clip.id, clip.input, analysis, saveSignal);
            persisted.current = true;
          }
          await replays.update(clip.id, snapshot, saveSignal);
          persistedReport.current = snapshot;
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
  async function close(destination?: AnalysisPane) {
    if (exitBusy) return;
    if (destination) exitDestination.current = destination;
    dismissScoreReveal();
    player.pause();
    poseAbort.current?.abort();
    connectionAbort.current?.abort();
    setExitBusy(true);
    const saved = await prepareToLeave();
    if (!mounted.current) return;
    setExitBusy(false);
    if (saved) onClose(exitDestination.current);
  }
  useEffect(() => {
    navigation?.setOptions({
      headerLeft: () => (
        <IconButton
          label={copy("Close analysis")}
          icon={ArrowLeft}
          onPress={() => void close()}
        />
      ),
    });
  });
  function flushReport() {
    return saveLatest(
      () => latestReport.current,
      save,
      () => !mounted.current || persistenceAbort.current.signal.aborted,
    );
  }
  async function prepareToLeave() {
    if (!(await flushReport())) {
      if (mounted.current) setExitPrompt(true);
      return false;
    }
    return mounted.current;
  }
  useEffect(() => {
    beforeReplace.current = async () => {
      dismissScoreReveal();
      player.pause();
      poseAbort.current?.abort();
      connectionAbort.current?.abort();
      return prepareToLeave();
    };
    return () => {
      beforeReplace.current = null;
    };
  });
  async function discard() {
    const message = "Delete this video and its report from this device?";
    const action = async () => {
      dismissScoreReveal();
      persistenceAbort.current.abort();
      poseAbort.current?.abort();
      connectionAbort.current?.abort();
      await pendingSave.current;
      try {
        await replays.remove(clip.id);
        onClose(exitDestination.current);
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
    if (
      analysisStart.automatic({
        usable: usable && !clipBlocked && !poseNeedsReplacement,
        busy: connectionBusy || poseBusy || techniqueBusy,
        focused: focused && foreground,
        picking,
      })
    )
      requestAnalysis();
  }, [
    analysisStart,
    usable,
    clipBlocked,
    poseNeedsReplacement,
    connectionBusy,
    poseBusy,
    techniqueBusy,
    focused,
    foreground,
    picking,
  ]);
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
  const hasTechniqueFeedback = gradedShotTechnique(technique, duration);
  const canRegrade =
    gradingCanRetry || (validShotTechnique(technique, duration) && !hasTechniqueFeedback);
  const needsClearerClip = gradingNeedsClip || canRegrade;
  const techniqueIssue =
    techniqueError ||
    (validShotTechnique(technique, duration) && !hasTechniqueFeedback
      ? SHOT_TECHNIQUE_UNGRADED_MESSAGE
      : "");
  const refreshFeedbackDisabled =
    !usable ||
    clipBlocked ||
    poseNeedsReplacement ||
    techniqueBusy ||
    connectionBusy ||
    !focused ||
    !foreground ||
    picking ||
    targetEditing ||
    targetHashBusy ||
    transferNotice ||
    Boolean(pendingApproval.current) ||
    (poseBusy && !reviewWorkSettled.current);
  const playbackLabel = playing
    ? "Pause"
    : duration > 0 && time >= duration - 0.1
      ? "Replay"
      : "Play";
  return (
    <View style={{ gap: 12 }}>
      <AnalysisProcessing
        state={
          processing &&
          focused &&
          foreground &&
          !picking &&
          processingContext.current?.accountId === playerAccount.userId &&
          processingContext.current.revision === playerAccount.revision &&
          processingContext.current.target === targetSelectionKey(targetSelection)
            ? processing
            : null
        }
        reducedMotion={reducedMotion}
        onCancel={() => {
          dismissScoreReveal();
          poseAbort.current?.abort();
        }}
        onPresented={(ticket) => processingFlow.presented(ticket)}
        onRevealComplete={(ticket) => processingFlow.finish(ticket)}
      />
      <ShotSharingNotice
        key={sharingApproval?.presentation ?? "initial"}
        visible={transferNotice}
        service={sharingService}
        insetStyle={modalInsets}
        disabled={
          !usable || connectionBusy || poseBusy || picking || !focused || !foreground
        }
        onApprove={() => void approveTransfer(sharingApproval)}
        onCancel={cancelTransfer}
        onDismiss={() => sharingDismissed(sharingApproval)}
      />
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
          {!processing ? (
            <VideoView
              player={player}
              nativeControls={false}
              contentFit={previewFit}
              surfaceType="textureView"
              style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
            />
          ) : null}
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
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={statusCopy(playbackLabel)}
            disabled={!usable}
            onPress={togglePlayback}
            style={({ pressed }) => [
              styles.videoPlay,
              { opacity: !usable ? 0.35 : pressed ? 0.7 : 1 },
            ]}
          >
            {playing ? (
              <Pause size={24} color="#FFFFFF" strokeWidth={1.5} aria-hidden />
            ) : (
              <Play size={24} color="#FFFFFF" strokeWidth={1.5} aria-hidden />
            )}
          </ScalePressable>
        </View>
      </View>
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
            currentTarget.current = selected;
            setTargetSelection(selected);
            setTargetEditing(false);
            setPose(null);
            setTechnique(null);
            setPoseError("");
            setPoseNeedsReplacement(false);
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
      <View style={{ gap: 12 }}>
        {connectionBusy ? (
          <View style={styles.transportRow}>
            <Text accessibilityLiveRegion="polite" style={s.h3}>
              {copy("Checking analysis connection…")}
            </Text>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={copy("Cancel connection check")}
              onPress={() => connectionAbort.current?.abort()}
              style={styles.quietAction}
            >
              <Text style={[s.small, { color: C.ink }]}>{copy("Cancel")}</Text>
            </ScalePressable>
          </View>
        ) : !processing &&
          poseBusy &&
          !needsClearerClip &&
          (!hasTechniqueFeedback || techniqueBusy) ? (
          <View style={styles.transportRow}>
            <Text accessibilityLiveRegion="polite" style={s.h3}>
              {copy("Reviewing your shot…")}
            </Text>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={copy("Cancel analysis")}
              onPress={() => poseAbort.current?.abort()}
              style={styles.quietAction}
            >
              <Text style={[s.small, { color: C.ink }]}>{copy("Cancel")}</Text>
            </ScalePressable>
          </View>
        ) : poseError && !hasTechniqueFeedback && !needsClearerClip ? (
          <>
            <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
              {statusCopy(poseError)}
            </Text>
            {!poseNeedsReplacement && !clipBlocked ? (
              <Button
                label={copy("Retry analysis")}
                kind="secondary"
                disabled={!usable}
                onPress={() => requestAnalysis()}
              />
            ) : null}
          </>
        ) : techniqueIssue ? (
          <>
            <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
              {statusCopy(techniqueIssue)}
            </Text>
            {needsClearerClip ? (
              <>
                {canRegrade ? (
                  <Button
                    label={copy("Try analysis again")}
                    kind="lime"
                    onPress={requestFreshReview}
                  />
                ) : null}
                <Button
                  label={copy("Choose a clearer clip")}
                  kind="secondary"
                  onPress={() => void close()}
                />
              </>
            ) : (
              <Button
                label={copy("Retry technique review")}
                kind="secondary"
                disabled={
                  !usable || picking || !focused || clipBlocked || poseNeedsReplacement
                }
                onPress={() => requestAnalysis()}
              />
            )}
          </>
        ) : !hasTechniqueFeedback &&
          !pose &&
          !transferNotice &&
          !targetEditing &&
          !targetHashBusy ? (
          <>
            <Text style={s.small}>
              {copy("Analysis is optional. Review sharing before sending.")}
            </Text>
            <Button
              label={copy("Analyze shot")}
              kind="lime"
              disabled={!usable}
              onPress={() => requestAnalysis()}
            />
          </>
        ) : null}
      </View>
      <View style={[styles.techniqueSection, { borderColor: C.line }]}>
        {signInRequired && playerAccount.eligible ? (
          <Button
            label={accountText.signIn}
            kind="secondary"
            onPress={() => onSignIn?.()}
          />
        ) : signInRequired ? (
          <Text style={s.small}>{accountText.restricted}</Text>
        ) : null}
      </View>
      <ShotFeedback
        review={hasTechniqueFeedback ? technique : null}
        duration={duration}
        busy={techniqueBusy || connectionBusy}
        unavailable={
          !usable ||
          clipBlocked ||
          Boolean(videoError || techniqueIssue || (!hasTechniqueFeedback && poseError)) ||
          techniqueConnectionRequired ||
          targetEditing ||
          picking
        }
        onSeek={seek}
        onRefreshFeedback={requestFreshReview}
        refreshFeedbackDisabled={refreshFeedbackDisabled}
      />
      {saveError ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {statusCopy(saveError)}
        </Text>
      ) : null}
    </View>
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
  techniqueSection: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8,
    gap: 8,
  },
  reportOptions: {
    alignSelf: "flex-end",
    maxWidth: "100%",
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  captureButtons: { gap: 12 },
  captureButton: {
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
    fontFamily: systemFontFamily,
    fontWeight: "600",
    fontSize: 17,
    lineHeight: 24,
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
  videoPlay: {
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
