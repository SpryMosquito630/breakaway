import { accountEntryCopy } from "../i18n/accountEntry";
import {
  OnboardingSignIn,
  type OnboardingSignInHandle,
} from "../components/OnboardingSignIn";
import {
  onboardingAccountReady,
  onboardingAccountRequired,
} from "../domain/onboardingAccount";
import { useOnboardingAccount } from "../social/useOnboardingAccount";
import { socialConnection } from "../social/network";
import { presentOnboardingFeedback } from "../i18n/onboardingFeedback";
import { formatDate, formatNumber } from "../i18n/catalog";
import { presentPlayerStyle, pitchLabel } from "../i18n/playerStyles.es";
import { presentDrill } from "../i18n/presentDrill";
import { trainingDrillMinutes } from "../i18n/trainingWeekPlan";
import {
  experienceLabel,
  gearLabel,
  goalLabel,
  positionLabel,
  spaceLabel,
  weekdayLabel,
} from "../i18n/domainLabels";
import { countLabel, template } from "../i18n/templates";
import { drillName } from "../i18n/drillNames";
import { useLocale } from "../i18n/LocaleProvider";
import { helpAreaLabel, obstacleLabel, needsCopy } from "../i18n/trainingNeeds";
import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import { DrillArtwork } from "../components/DrillArtwork";
import { ScalePressable } from "../components/usePressScale";
import { OnboardingHeading } from "../components/OnboardingHeading";
import { OnboardingComparison } from "../components/OnboardingComparison";
import { OnboardingFeedbackToast } from "../components/OnboardingFeedbackToast";
import { OnboardingAcknowledgement } from "../components/OnboardingAcknowledgement";
import { OnboardingPlanBuild } from "../components/OnboardingPlanBuild";
import {
  onboardingAcknowledged,
  onboardingCoachAllowed,
  type OnboardingAcknowledgement as Acknowledgement,
  type OnboardingCoachChoice,
} from "../domain/onboardingAcknowledgement";
import { coachPermissionStore } from "../coachAi/permissionStore";
import { permissionFor } from "../coachAi/permission";
import { onboardingAcknowledgementCopy } from "../i18n/onboardingAcknowledgement";
import {
  barLabelStyle,
  entranceStyle,
  growingBarStyle,
  useOnboardingEntrance,
} from "../components/useOnboardingEntrance";
import {
  feedbackAfterAnswer,
  feedbackAfterContinue,
  type OnboardingFeedback,
} from "../domain/onboardingFeedback";
import { MeasurementWheel } from "../components/MeasurementWheel";
import {
  canonicalMeasurement,
  displayMeasurement,
  measurementValues,
  measurementRowHeight,
  measurementDefaultsForEntry,
  imperialFeet,
  inchesForFeet,
  imperialHeightFromCm,
  chooseImperialHeightPart,
  formatImperialHeight,
  type ImperialHeightDraft,
} from "../domain/measurementWheel";
import {
  PositionConfirmationBackground,
  WelcomeBackground,
} from "../components/WelcomeBackground";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CalendarDays,
  Target,
  Footprints,
  ChevronRight,
  Shield,
  Droplets,
  Utensils,
  CircleDot,
  Zap,
  Flame,
  Brain,
  Heart,
  Star,
  TrendingUp,
  ChevronDown,
  GraduationCap,
  Landmark,
  Trophy,
  Bell,
} from "lucide-react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Line,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { useApp } from "../state/AppState";
import {
  ConcentricSegmentBackground,
  hasNativeConcentricCorners,
} from "../components/ConcentricBackground";
import { days, type Position } from "../domain/model";
import {
  helpAreaIds,
  obstaclesForPriority,
  toggleExclusiveChoice,
  type HelpArea,
} from "../domain/trainingNeeds";
import { profileFromDraft } from "../domain/onboarding";
import {
  answerOptions,
  trainingLocations,
  trainingSetupForLocation,
  equipmentChoices,
  toggleEquipment,
  pitchMarkerSelected,
  patchFlowDraft,
  aspirations,
  allergyOptions,
  snapshotStyles,
  weekActivities,
  flowSteps,
  flowStepsForDraft,
  adjacentFlowStepIndex,
  autoAdvanceSteps,
  secondaryActionForStep,
  finishOnboardingDraft,
  isFlowStepReady,
  hasEligiblePriorityDrill,
  type FlowDraft,
  type OnboardingAnswers,
  type FlowStep,
} from "../domain/onboardingFlow";
import {
  centeredPlayerStyleIndex,
  playerStylesForPosition,
} from "../domain/playerStyles";
import { playerStyleImages } from "../data/playerStyleImages";
import {
  createQuestionAdvance,
  createSceneTransition,
  sceneTransitionForSteps,
} from "../domain/questionAdvance";
import { onboardingPlanPreview } from "../domain/onboardingPlan";
import { useReminders } from "../notifications/RemindersProvider";
import { skillProfile } from "../domain/skillProfile";
import { playerCardStatus } from "../i18n/playerCard";
import {
  experienceStartingRatings,
  onboardingStartingOverall,
  onboardingStartingStats,
} from "../domain/playerCardRatings";
import { haptic } from "../utils/haptics";
import {
  OnboardingPlayerCard,
  PlayerCardFinish,
} from "../components/OnboardingPlayerCard";

const colors = {
  background: "#080F0B",
  panel: "#131714",
  selected: "#1E2B1A",
  line: "#35432F",
  lime: "#B6FF3B",
  white: "#F7FAF2",
  muted: "#ADB7A8",
};
const photo = require("../../assets/training-editorial.webp");

const questionTitles: Partial<Record<(typeof flowSteps)[number], [string, string?]>> = {
  frequency: ["Question #1", "How often do you currently play or train?"],
  club: ["Question #2", "Do you play for a club?"],
  clubName: ["Question #2.5", "What’s the name of your club?"],
  ambition: ["Question #3", "What’s your biggest goal right now?"],
  tracking: ["Question #4", "Do you currently track your matches or training sessions?"],
  blocker: ["Question #5", "What usually stops you from tracking consistently?"],
  motivation: ["Question #6", "What’s your main goal right now?"],
  trainingLocation: ["Where can you train?"],
  position: ["Where do you play?"],
  experience: ["What’s your playing level?"],
  bodyGoal: ["Your training goal", "What feels right for you?"],
  consistency: ["Question #11", "How would you describe your current consistency?"],
  duration: ["Your session", "How much time can you protect?"],
  space: ["Your space", "Where will you practice?"],
  diet: ["How do you eat?", "For your optional practice-day checklist."],
  foodSource: ["Question #17", "Where does your food come from most days?"],
};
const fieldForStep = new Set(
  Object.keys(answerOptions).filter((key) => key !== "playstyle"),
);
const pitches: { short: string; position: Position; x: number; y: number }[] = [
  { short: "ST", position: "Forward", x: 50, y: 6 },
  { short: "LW", position: "Forward", x: 14, y: 14 },
  { short: "RW", position: "Forward", x: 86, y: 14 },
  { short: "AM", position: "Midfielder", x: 50, y: 31 },
  { short: "LM", position: "Midfielder", x: 14, y: 48 },
  { short: "CM", position: "Midfielder", x: 50, y: 48 },
  { short: "RM", position: "Midfielder", x: 86, y: 48 },
  { short: "DM", position: "Midfielder", x: 50, y: 65 },
  { short: "LB", position: "Defender", x: 14, y: 81 },
  { short: "RB", position: "Defender", x: 86, y: 81 },
  { short: "CB", position: "Defender", x: 38, y: 89 },
  { short: "CB", position: "Defender", x: 64, y: 89 },
  { short: "GK", position: "Goalkeeper", x: 50, y: 98 },
];
/** Preserve localized wording while keeping supporting chrome in sentence case. */
function sentenceCaseLabel(value: string, locale: string) {
  const lower = value.toLocaleLowerCase(locale);
  return lower.charAt(0).toLocaleUpperCase(locale) + lower.slice(1);
}
function BarFill({ id, top, bottom }: { id: string; top: string; bottom: string }) {
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" rx="18" fill={`url(#${id})`} />
    </Svg>
  );
}
function Copy({
  children,
  muted = false,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  muted?: boolean;
  numberOfLines?: number;
  style?: any;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[styles.copy, muted && { color: colors.muted }, style]}
    >
      {children}
    </Text>
  );
}
function Heading({
  children,
  center = false,
}: {
  children: React.ReactNode;
  center?: boolean;
}) {
  return (
    <Text
      accessibilityRole="header"
      style={[styles.heading, center && { textAlign: "center" }]}
    >
      {children}
    </Text>
  );
}
function Tag({
  children,
  center = false,
}: {
  children: React.ReactNode;
  center?: boolean;
}) {
  return (
    <View style={[styles.tag, center && { alignSelf: "center" }]}>
      <Text style={styles.tagText}>{children}</Text>
    </View>
  );
}
function FocusInput({
  purple = false,
  style,
  onFocus,
  onBlur,
  ...props
}: React.ComponentProps<typeof TextInput> & { purple?: boolean }) {
  const [focused, setFocused] = useState(false);
  const accent = colors.lime;
  return (
    <TextInput
      {...props}
      selectionColor={accent}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[style, focused && { borderColor: accent }]}
    />
  );
}
function Option({
  label,
  sub,
  selected,
  onPress,
  number,
  color,
  multiple = false,
  icon: Icon,
  editorial,
  purple = false,
}: {
  label: string;
  sub?: string;
  selected: boolean;
  onPress: () => void;
  number?: number;
  color?: string;
  multiple?: boolean;
  icon?: typeof Target;
  editorial?: "level" | "commitment";
  purple?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
      accessibilityState={{ checked: selected, selected }}
      aria-checked={selected}
      onPress={() => {
        haptic("selection");
        onPress();
      }}
      style={({ pressed }) => [
        styles.option,
        number ? styles.numberedOption : null,
        editorial ? styles.editorialOption : null,
        editorial === "commitment" ? { minHeight: 68 } : null,
        color ? [styles.goalOption, { backgroundColor: color }] : null,
        selected && styles.optionSelected,
        selected && color ? { backgroundColor: color } : null,
        purple ? styles.purpleOption : null,
        purple && selected ? styles.purpleOptionSelected : null,
        pressed && { opacity: 0.78 },
      ]}
    >
      {Icon ? (
        <View style={editorial ? styles.levelIcon : styles.goalIcon}>
          <Icon size={editorial ? 21 : 18} color={editorial ? "#C3CABF" : colors.white} />
        </View>
      ) : null}
      {number ? (
        <View style={[styles.number, selected && { backgroundColor: colors.lime }]}>
          {selected ? (
            <Check size={14} color={colors.background} strokeWidth={3} />
          ) : (
            <Text style={styles.numberText}>{number}</Text>
          )}
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 4 }}>
        <Copy
          style={{
            fontFamily: number || editorial ? "Archivo_600SemiBold" : "Archivo_500Medium",
            fontSize: 14,
            lineHeight: 20,
          }}
        >
          {label}
        </Copy>
        {sub ? (
          <Copy
            muted
            style={{ fontSize: editorial ? 11 : 12, lineHeight: editorial ? 16 : 17 }}
          >
            {sub}
          </Copy>
        ) : null}
      </View>
      {!number ? (
        <View
          style={[
            styles.radio,
            multiple ? { borderRadius: 4 } : null,
            color ? styles.goalRadio : null,
            editorial ? styles.editorialRadio : null,
            purple ? { borderColor: colors.muted } : null,
            selected && {
              backgroundColor: colors.lime,
              borderColor: colors.lime,
            },
          ]}
        >
          {selected ? (
            <Check size={14} color={colors.background} strokeWidth={3} />
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}
function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.note}>
      <View style={styles.noteIcon}>
        <CalendarDays size={19} color={colors.lime} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Copy style={{ fontFamily: "Archivo_600SemiBold" }}>{title}</Copy>
        <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
          {children}
        </Copy>
      </View>
    </View>
  );
}
function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Check size={16} color={colors.lime} />
      <Copy muted style={{ flex: 1 }}>
        {label}
      </Copy>
      <Copy
        style={{ textAlign: "right", flexShrink: 1, fontFamily: "Archivo_600SemiBold" }}
      >
        {value}
      </Copy>
    </View>
  );
}
export function Onboarding({
  onComplete,
  replay = false,
  focused = true,
}: { onComplete?: () => void; replay?: boolean; focused?: boolean } = {}) {
  const { data, update, catalog: drills } = useApp();
  const { text, locale } = useLocale();
  const needText = needsCopy[locale];
  const reminders = useReminders();
  const [remindersRequested, setRemindersRequested] = useState(false);
  const consentCopy = onboardingAcknowledgementCopy[locale];
  const [coachChoice, setCoachChoice] = useState<OnboardingCoachChoice>({
    allowOpenAi: false,
    savedTrainingAllowed: false,
  });
  const [savingCoachChoice, setSavingCoachChoice] = useState(false);
  const [coachPermissionNotice, setCoachPermissionNotice] = useState<string | null>(null);
  const [acknowledgement, setAcknowledgement] = useState<Acknowledgement>({
    trainingSafety: false,
    aiLimitations: false,
  });
  const finishingOnboarding = useRef(false);
  const completionAttempt = useRef(0);
  const checkingCoachPermission = useRef(false);
  const permissionDraftAge = useRef<FlowDraft["ageBand"]>(undefined);
  const inset = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  // One reference scale keeps the title, card and photo in proportion across phones.
  // Clean 444×960 frame: title y84, card x67/y182, 310×669, photo 390 high.
  const playerReferenceScale = Math.min(width / 444, 360 / 310);
  const playerCardWidth = 310 * playerReferenceScale;
  // Measure the area left between the actual heading and fixed Continue footer.
  // Keep the reference card width; shorten its photo before shrinking typography.
  const [playerViewportHeight, setPlayerViewportHeight] = useState(0);
  const [playerBodyHeight, setPlayerBodyHeight] = useState(215);
  const playerTopGap = Math.min(24, height * 0.025);
  const playerCardHeight = Math.min(
    669 * playerReferenceScale,
    Math.max(
      0,
      (playerViewportHeight || height - inset.top - inset.bottom - 240) -
        playerTopGap -
        8,
    ),
  );
  const playerPhotoHeight = Math.max(
    0,
    Math.min(390 * playerReferenceScale, playerCardHeight - playerBodyHeight - 4),
  );
  const playerCardInset = (width - playerCardWidth) / 2;
  const playerCardGap = 33 * playerReferenceScale;
  const playerCarousel = useRef<ScrollViewInstance>(null);
  const selectedPlayerName = useRef<string | undefined>(undefined);
  const accountSignIn = useRef<OnboardingSignInHandle>(null);
  const [index, setIndex] = useState(0);
  // Revisited questions retain their readable heading, including a canceled forward trip.
  const visitedScenes = useRef(new Set([0]));
  const [firstSceneVisit, setFirstSceneVisit] = useState(true);
  const [draft, setDraft] = useState<FlowDraft>({});
  useLayoutEffect(() => {
    setCoachChoice({ allowOpenAi: false, savedTrainingAllowed: false });
    setCoachPermissionNotice(null);
  }, [draft.ageBand]);
  const liveDraft = useRef(draft);
  liveDraft.current = draft;
  const [imperial, setImperial] = useState(false);
  const [heightPartsDraft, setHeightPartsDraft] = useState<ImperialHeightDraft>({});
  const [measurementEntryIndex, setMeasurementEntryIndex] = useState(-1);
  const heightPartsRef = useRef<ImperialHeightDraft>({});
  const [activeMeasurementWheel, setActiveMeasurementWheel] = useState<string | null>(
    null,
  );
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<OnboardingFeedback | null>(null);
  const presentedFeedback = useMemo(
    () => (feedback ? presentOnboardingFeedback(feedback, locale) : null),
    [feedback, locale],
  );
  const [reducedMotionEnabled, setReducedMotionEnabled] = useState(true);
  const [footerMeasure, setFooterMeasure] = useState({ index: -1, height: 0 });
  const [pendingAdvance] = useState(() => createQuestionAdvance());
  const [sceneMotion] = useState(() => createSceneTransition());
  const [slide] = useState(() => new Animated.Value(1));
  const [introReveal] = useState(() => new Animated.Value(1));
  const [introDetails] = useState(() => new Animated.Value(1));
  const [outgoing, setOutgoing] = useState<{
    index: number;
    node: React.ReactNode;
    direction: 1 | -1;
    motion: ReturnType<typeof sceneTransitionForSteps>;
  } | null>(null);
  const scene = useRef<React.ReactNode>(null);
  const transitionBusy = useRef(false);
  const currentIndex = useRef(0);
  const mounted = useRef(true);
  const foreground = useRef(AppState.currentState === "active");
  const focus = useRef(focused);
  const reduceMotion = useRef(true);
  const settleScene = () => {
    sceneMotion.cancel();
    transitionBusy.current = false;
    slide.setValue(1);
    if (mounted.current) setOutgoing(null);
  };
  const goTo = (next: number) => {
    if (next !== currentIndex.current) {
      if (flowSteps[currentIndex.current] === "account") {
        if (
          socialConnection?.cancelEmailCode() === "accepted" ||
          socialConnection?.cancelOAuth() === "accepted"
        )
          return;
      }
      completionAttempt.current++;
      if (checkingCoachPermission.current) {
        checkingCoachPermission.current = false;
        setSavingCoachChoice(false);
        void coachPermissionStore.clear();
      }
    }
    pendingAdvance.cancel();
    // Freeze a partially revealed intro for its outgoing dissolve, rather than
    // snapping the retained scene to its final layout before it fades away.
    introReveal.stopAnimation();
    introDetails.stopAnimation();
    const interrupted = transitionBusy.current;
    settleScene();
    if (next === currentIndex.current) return;
    if (
      !interrupted &&
      !reduceMotion.current &&
      focus.current &&
      foreground.current &&
      scene.current
    ) {
      transitionBusy.current = true;
      slide.setValue(0);
      setOutgoing({
        index: currentIndex.current,
        node: scene.current,
        direction: next > currentIndex.current ? 1 : -1,
        motion: sceneTransitionForSteps(flowSteps[currentIndex.current], flowSteps[next]),
      });
    }
    if (flowSteps[next] === "intro") {
      introReveal.setValue(reduceMotion.current ? 1 : 0);
      introDetails.setValue(reduceMotion.current ? 1 : 0);
    }
    setFirstSceneVisit(!visitedScenes.current.has(next));
    visitedScenes.current.add(next);
    currentIndex.current = next;
    setIndex(next);
  };
  useLayoutEffect(() => {
    if (flowSteps[index] !== "intro") return;
    if (reducedMotionEnabled || !focused || !foreground.current) {
      introReveal.setValue(1);
      introDetails.setValue(1);
      return;
    }
    // One brief entrance keeps the full introduction and action available.
    const animation = Animated.parallel([
      Animated.timing(introReveal, {
        toValue: 1,
        duration: 220,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(introDetails, {
        toValue: 1,
        duration: 220,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: Platform.OS !== "web",
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [index, focused, reducedMotionEnabled, introReveal, introDetails]);
  useLayoutEffect(() => {
    if (!outgoing) return;
    sceneMotion.start(
      (complete) => {
        const animation = Animated.timing(slide, {
          toValue: 1,
          duration: outgoing.motion.duration,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: Platform.OS !== "web",
        });
        animation.start(({ finished }) => {
          if (finished) complete();
        });
        return () => animation.stop();
      },
      () => {
        transitionBusy.current = false;
        slide.setValue(1);
        setOutgoing(null);
      },
    );
  }, [outgoing, sceneMotion, slide]);
  const goBack = () => {
    setFeedback(null);
    haptic("light");
    if (flowSteps[currentIndex.current] === "account" && accountSignIn.current?.back())
      return;
    goTo(adjacentFlowStepIndex(currentIndex.current, liveDraft.current, -1, replay));
  };
  useLayoutEffect(() => {
    focus.current = focused;
    if (!focused) {
      introReveal.stopAnimation();
      introReveal.setValue(1);
      introDetails.stopAnimation();
      introDetails.setValue(1);
      setFeedback(null);
      pendingAdvance.cancel();
      settleScene();
    }
  }, [focused, pendingAdvance]);
  useEffect(() => {
    mounted.current = true;
    let preferenceChanged = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted.current && !preferenceChanged) {
          reduceMotion.current = enabled;
          setReducedMotionEnabled(enabled);
        }
      })
      .catch(() => {});
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        preferenceChanged = true;
        reduceMotion.current = enabled;
        setReducedMotionEnabled(enabled);
        if (enabled) {
          introReveal.stopAnimation();
          introReveal.setValue(1);
          introDetails.stopAnimation();
          introDetails.setValue(1);
          settleScene();
        }
      },
    );
    const state = AppState.addEventListener("change", (value) => {
      foreground.current = value === "active";
      if (!foreground.current) {
        introReveal.stopAnimation();
        introReveal.setValue(1);
        introDetails.stopAnimation();
        introDetails.setValue(1);
        setFeedback(null);
        pendingAdvance.cancel();
        settleScene();
      }
    });
    return () => {
      mounted.current = false;
      if (checkingCoachPermission.current) void coachPermissionStore.clear();
      introReveal.stopAnimation();
      introDetails.stopAnimation();
      pendingAdvance.cancel();
      settleScene();
      motion.remove();
      state.remove();
    };
  }, [pendingAdvance]);
  useEffect(() => {
    if (Platform.OS !== "android" || index === 0) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [index]);
  const step: FlowStep = flowSteps[index];
  const activeFlowSteps = flowStepsForDraft(draft, replay);
  const activeIndex = activeFlowSteps.indexOf(step);
  const entrance = useOnboardingEntrance(step, focused, reducedMotionEnabled);
  const automatic = autoAdvanceSteps.includes(step);
  const answers = draft.answers ?? {};
  useLayoutEffect(() => {
    if (step !== "measurements") {
      setMeasurementEntryIndex(-1);
      return;
    }
    const parts = imperialHeightFromCm(measurementDefaultsForEntry(answers).heightCm);
    heightPartsRef.current = parts;
    setHeightPartsDraft(parts);
    setDraft((current) => {
      const values = measurementDefaultsForEntry(current.answers ?? {});
      return patchFlowDraft(current, { answers: values });
    });
    // Mount wheels only after their initial values exist. Their first native offset
    // must use 175/70, rather than mounting once at an unanswered fallback position.
    setMeasurementEntryIndex(index);
  }, [step]);
  const availablePlayerStyles = playerStylesForPosition(
    draft.position,
    answers.positionDetail,
  );
  const playerRosterKey = availablePlayerStyles.map((player) => player.id).join("-");
  useEffect(() => setPlayerBodyHeight(0), [playerRosterKey, width, fontScale]);
  // Initial positioning is stable during a drag. Live selection must never control offset.
  const initialPlayerOffset = useMemo(
    () => ({
      x:
        Math.max(
          0,
          availablePlayerStyles.findIndex((player) => player.name === answers.playstyle),
        ) *
        (playerCardWidth + playerCardGap),
      y: 0,
    }),
    [step, playerRosterKey, playerCardWidth, playerCardGap],
  );
  selectedPlayerName.current = answers.playstyle;
  // This inspiration carousel alone follows the centered reference card automatically.
  // Other questions still require an explicit answer.
  useLayoutEffect(() => {
    if (step !== "playstyle") return;
    setDraft((current) => {
      const roster = playerStylesForPosition(
        current.position,
        current.answers?.positionDetail,
      );
      if (roster.some((player) => player.name === current.answers?.playstyle))
        return current;
      return patchFlowDraft(current, { answers: { playstyle: roster[0].name } });
    });
  }, [step, playerRosterKey]);
  const selectCenteredPlayer = (offset: number) => {
    if (
      step !== "playstyle" ||
      currentIndex.current !== index ||
      transitionBusy.current ||
      !mounted.current ||
      !focus.current ||
      !foreground.current ||
      !Number.isFinite(offset)
    )
      return;
    const centeredIndex = centeredPlayerStyleIndex(
      offset,
      playerCardWidth + playerCardGap,
      availablePlayerStyles.length,
    );
    const name = availablePlayerStyles[centeredIndex].name;
    if (selectedPlayerName.current === name) return;
    selectedPlayerName.current = name;
    haptic("selection");
    setDraft((current) => patchFlowDraft(current, { answers: { playstyle: name } }));
  };
  const profile = profileFromDraft(draft);
  const field = fieldForStep.has(step) ? (step as keyof typeof answerOptions) : undefined;
  const selected = field ? answers[field] : undefined;
  const invalidWeekTime = Object.values(answers.week ?? {}).some(
    (row) => row?.time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time),
  );
  const account = useOnboardingAccount(
    draft.ageBand,
    focused && (step === "account" || step === "beforeStart"),
    replay,
  );
  const accountReady = onboardingAccountReady(draft.ageBand, account, replay);
  const currentAccountReady = () =>
    !onboardingAccountRequired(liveDraft.current.ageBand, replay) ||
    (!!socialConnection?.isAllowed() &&
      onboardingAccountReady(
        liveDraft.current.ageBand,
        socialConnection.getSnapshot(),
        replay,
      ));
  const ready =
    isFlowStepReady(draft, step, drills) &&
    (step !== "schedule" || !invalidWeekTime) &&
    (step !== "beforeStart" ||
      (onboardingAcknowledged(acknowledgement) && !savingCoachChoice && accountReady));
  const ratings = skillProfile(false, data.assessments ?? []);
  const startingRating = onboardingStartingOverall(
    data,
    answers.playingLevel ?? answers.years,
  );
  const startingStats = onboardingStartingStats(
    data,
    startingRating,
    draft.position,
    answers,
  );
  const matchCount = Object.values(answers.week ?? {}).filter(
    (row) => row?.activity === "Match",
  ).length;
  const patch = (
    next: Partial<FlowDraft> | ((current: FlowDraft) => Partial<FlowDraft>),
  ) => {
    if (
      currentIndex.current !== index ||
      transitionBusy.current ||
      !mounted.current ||
      !focus.current ||
      !foreground.current
    )
      return;
    const apply = () => {
      const resolve = (current: FlowDraft) =>
        patchFlowDraft(current, typeof next === "function" ? next(current) : next);
      setDraft(resolve);
      const message = feedbackAfterAnswer(step, resolve(draft));
      if (message) setFeedback(message);
    };
    if (!automatic) {
      apply();
      return;
    }
    pendingAdvance.choose(
      apply,
      () => {
        if (
          mounted.current &&
          focus.current &&
          foreground.current &&
          currentIndex.current === index
        )
          goTo(adjacentFlowStepIndex(index, liveDraft.current, 1, replay));
      },
      reduceMotion.current ? 0 : 180,
    );
  };
  const answer = (next: Partial<OnboardingAnswers>) => patch({ answers: next });
  const heightParts =
    answers.heightCm === undefined
      ? heightPartsDraft
      : imperialHeightFromCm(answers.heightCm);
  const chooseHeightPart = (part: keyof ImperialHeightDraft, value: number) => {
    const previous = heightPartsRef.current;
    const next = chooseImperialHeightPart(previous, part, value);
    heightPartsRef.current = next.parts;
    setHeightPartsDraft(next.parts);
    answer({ heightCm: next.centimeters });
  };
  const chooseMetricHeight = (value: number) => {
    const centimeters = canonicalMeasurement("height", value, false);
    const parts = imperialHeightFromCm(centimeters);
    heightPartsRef.current = parts;
    setHeightPartsDraft(parts);
    answer({ heightCm: centimeters });
  };
  const wheelInteraction = (name: string, active: boolean) =>
    setActiveMeasurementWheel((current) =>
      active ? name : current === name ? null : current,
    );

  const commitOnboarding = () => {
    if (
      finishingOnboarding.current ||
      !mounted.current ||
      !focus.current ||
      !foreground.current ||
      currentIndex.current !== index ||
      step !== "beforeStart" ||
      !profile ||
      !isFlowStepReady(liveDraft.current, "beforeStart", drills) ||
      !currentAccountReady() ||
      !onboardingAcknowledged(acknowledgement) ||
      permissionDraftAge.current !== liveDraft.current.ageBand
    )
      return;
    finishingOnboarding.current = true;
    haptic("success");
    update((st) => finishOnboardingDraft(st, liveDraft.current, drills, replay) ?? st);
    if (remindersRequested) void reminders.setEnabled(true);
    onComplete?.();
  };
  const finishWithCoachChoice = async (allow = coachChoice.allowOpenAi) => {
    if (
      finishingOnboarding.current ||
      checkingCoachPermission.current ||
      !mounted.current ||
      !focus.current ||
      !foreground.current ||
      currentIndex.current !== index ||
      !profile ||
      step !== "beforeStart" ||
      !currentAccountReady() ||
      !onboardingAcknowledged(acknowledgement)
    )
      return;
    // Keep a failed write visible until an explicit choice to finish without Coach.
    if (coachPermissionNotice) {
      void coachPermissionStore.clear();
      permissionDraftAge.current = draft.ageBand;
      continueAfterCoachChoice();
      return;
    }
    checkingCoachPermission.current = true;
    setSavingCoachChoice(true);
    setCoachPermissionNotice(null);
    const attempt = completionAttempt.current;
    permissionDraftAge.current = draft.ageBand;
    const allowed = allow && onboardingCoachAllowed(draft.ageBand, coachChoice);
    const record = permissionFor(
      draft.ageBand,
      allowed ? "allowed" : "declined",
      undefined,
      allowed && coachChoice.savedTrainingAllowed,
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    const saved = await Promise.race([
      record ? coachPermissionStore.save(record) : coachPermissionStore.clear(),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), 4000);
      }),
    ]);
    if (timer) clearTimeout(timer);
    if (
      attempt !== completionAttempt.current ||
      !mounted.current ||
      !focus.current ||
      !foreground.current ||
      currentIndex.current !== index ||
      liveDraft.current !== draft ||
      permissionDraftAge.current !== liveDraft.current.ageBand
    ) {
      if (attempt === completionAttempt.current && checkingCoachPermission.current) {
        checkingCoachPermission.current = false;
        if (mounted.current) setSavingCoachChoice(false);
        void coachPermissionStore.clear();
      }
      return;
    }
    checkingCoachPermission.current = false;
    setSavingCoachChoice(false);
    if (!saved) {
      void coachPermissionStore.clear();
      setCoachChoice({ allowOpenAi: false, savedTrainingAllowed: false });
      setCoachPermissionNotice(consentCopy.saveFailed);
      return;
    }
    continueAfterCoachChoice();
  };
  const continueAfterCoachChoice = () => {
    if (
      !mounted.current ||
      !focus.current ||
      !foreground.current ||
      currentIndex.current !== index ||
      step !== "beforeStart" ||
      !currentAccountReady() ||
      !onboardingAcknowledged(acknowledgement) ||
      permissionDraftAge.current !== liveDraft.current.ageBand
    )
      return;
    commitOnboarding();
  };
  const advance = () => {
    if (currentIndex.current !== index || transitionBusy.current) return;
    pendingAdvance.cancel();
    if (step === "account" && !currentAccountReady()) return;
    if (step === "name") Keyboard.dismiss();
    if (step === "beforeStart") {
      if (!profile) return;
      void finishWithCoachChoice();
    } else {
      const message = step === "equipment" ? null : feedbackAfterContinue(step, draft);
      if (message) setFeedback(message);
      haptic("medium");
      goTo(adjacentFlowStepIndex(index, liveDraft.current, 1, replay));
    }
  };
  const planPreview = useMemo(
    () => onboardingPlanPreview(data, draft, drills, replay),
    [data, draft, drills, replay],
  );
  const ids = planPreview?.session?.ids ?? [];
  const photoScreen = [
    "welcome",
    "intro",
    "level",
    "commitment",
    "positionConfirm",
    "assessment",
    "strengths",
    "fuel",
  ].includes(step);
  const purpleScreen = false;
  const name = answers.name?.trim();
  const greeting = name ? `, ${name}` : "";
  const title =
    step === "focus"
      ? [needText.focusTitle]
      : step === "priority"
        ? [needText.priorityTitle]
        : step === "obstacles"
          ? [needText.obstaclesTitle]
          : step === "trainingLocation"
            ? [text("Where can you train?")]
            : step === "equipment"
              ? [needText.equipmentHeading, needText.equipmentSubtitle]
              : step === "position"
                ? [text("Where do you play?")]
                : step === "experience"
                  ? [
                      locale === "es"
                        ? "¿Cuál es tu nivel de juego?"
                        : "What’s your playing level?",
                    ]
                  : questionTitles[step];
  let content: React.ReactNode = null;

  if (field) {
    const options = answerOptions[field];
    const levelDetails = [
      "Club academy or youth pathway",
      "University or college team",
      "Paid, but not full time",
      "Full-time contract",
      "Grassroots, Sunday league, casual",
    ];
    content = (
      <>
        {step === "level" ? (
          <View
            style={{ gap: 12, marginBottom: 16, paddingTop: Math.max(20, height * 0.09) }}
          >
            <Heading>What are you{"\n"}playing at?</Heading>
          </View>
        ) : null}
        {step === "commitment" ? (
          <View
            style={{ gap: 12, marginBottom: 18, paddingTop: Math.max(20, height * 0.09) }}
          >
            <Heading>How far are you{"\n"}taking this?</Heading>
          </View>
        ) : null}
        <View style={{ gap: 12 }}>
          {options.map((option, i) => (
            <Option
              key={option}
              label={option}
              editorial={
                step === "level"
                  ? "level"
                  : step === "commitment"
                    ? "commitment"
                    : undefined
              }
              icon={
                step === "level"
                  ? [GraduationCap, Landmark, Shield, Trophy, Footprints][i]
                  : undefined
              }
              sub={
                step === "level"
                  ? levelDetails[i]
                  : step === "commitment"
                    ? [
                        locale === "es"
                          ? "2–3 sesiones por semana"
                          : "2–3 sessions a week",
                        locale === "es"
                          ? "4–5 sesiones por semana"
                          : "4–5 sessions a week",
                        locale === "es" ? "Cada día que puedas" : "Every day you can",
                      ][i]
                    : undefined
              }
              selected={selected === option}
              onPress={() => answer({ [field]: option })}
              number={
                [
                  "frequency",
                  "club",
                  "ambition",
                  "tracking",
                  "blocker",
                  "motivation",
                  "consistency",
                  "bodyGoal",
                  "foodSource",
                ].includes(step)
                  ? i + 1
                  : undefined
              }
            />
          ))}
        </View>
      </>
    );
  } else
    switch (step) {
      case "welcome":
        content = (
          <View
            style={{
              flex: 1,
              justifyContent: "flex-end",
              gap: 16,
              paddingBottom: 16,
              minHeight: 390,
            }}
          >
            <Text style={styles.welcomeTitle}>{text("Your soccer\ntraining plan")}</Text>
          </View>
        );
        break;
      case "intro":
        content = (
          <Animated.View
            style={{
              gap: 22,
              paddingTop: 36,
              transform: [
                {
                  translateY: introReveal.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
              ],
            }}
          >
            <Tag>Before we start</Tag>
            <Heading>
              Serious about{"\n"}your game?{"\n"}Start with a plan.
            </Heading>
            <View style={styles.accentRule} />
            <Animated.View
              style={{
                gap: 22,
                opacity: introDetails,
              }}
            >
              <Copy muted>A few answers. One clear place to begin.</Copy>
              <View style={styles.panel}>
                {[
                  [Target, "Choose your first focus"],
                  [CalendarDays, "Find a week you can keep"],
                  [Footprints, "See your starting session"],
                ].map(([Icon, label]) => {
                  const ItemIcon = Icon as typeof Target;
                  return (
                    <View
                      key={String(label)}
                      style={{
                        flexDirection: "row",
                        gap: 14,
                        alignItems: "center",
                        paddingVertical: 10,
                      }}
                    >
                      <ItemIcon size={21} color={colors.lime} />
                      <Copy>{String(label)}</Copy>
                    </View>
                  );
                })}
              </View>
            </Animated.View>
          </Animated.View>
        );
        break;
      case "clubName":
        content = (
          <>
            <FocusInput
              accessibilityLabel="Club name, optional"
              placeholder="e.g. your local club"
              placeholderTextColor={colors.muted}
              value={answers.clubName ?? ""}
              maxLength={80}
              onChangeText={(clubName) => answer({ clubName })}
              style={styles.input}
              autoCapitalize="words"
            />
          </>
        );
        break;
      case "focus":
        content = (
          <View style={{ gap: 8 }}>
            {helpAreaIds.map((id) => (
              <Option
                key={id}
                label={helpAreaLabel(id, locale)}
                multiple
                selected={answers.helpAreas?.includes(id) ?? false}
                onPress={() =>
                  answer({
                    helpAreas: toggleExclusiveChoice(
                      answers.helpAreas ?? [],
                      id,
                    ) as HelpArea[],
                  })
                }
              />
            ))}
          </View>
        );
        break;
      case "priority":
        content = (
          <View style={{ gap: 12 }}>
            {(answers.helpAreas ?? []).map((id) => (
              <Option
                key={id}
                label={helpAreaLabel(id, locale)}
                selected={answers.priority === id}
                onPress={() => answer({ priority: id })}
              />
            ))}
            {answers.priority === "not-sure" ? (
              <Copy muted>{needText.unsureStarter}</Copy>
            ) : null}
          </View>
        );
        break;
      case "obstacles":
        content = (
          <View style={{ gap: 12 }}>
            {obstaclesForPriority(answers.priority).map((id) => (
              <Option
                key={id}
                label={obstacleLabel(id, locale)}
                multiple
                selected={answers.obstacles?.includes(id) ?? false}
                onPress={() =>
                  answer({
                    obstacles: toggleExclusiveChoice(answers.obstacles ?? [], id),
                  })
                }
              />
            ))}
          </View>
        );
        break;
      case "trainingLocation":
        content = (
          <View style={{ gap: 12 }}>
            {trainingLocations.map((location) => (
              <Option
                key={location.label}
                label={text(location.label)}
                selected={answers.trainingLocation === location.label}
                onPress={() => {
                  const setup = trainingSetupForLocation(location.label, draft.gear);
                  if (setup) patch(setup);
                }}
              />
            ))}
          </View>
        );
        break;
      case "equipment":
        content = (
          <View style={{ gap: 12 }}>
            <Option
              label={needText.ball}
              multiple
              selected={Array.isArray(draft.gear)}
              onPress={() =>
                patch((current) => ({
                  gear: toggleEquipment(current.gear, "ball"),
                }))
              }
            />
            {equipmentChoices.map((gear) => (
              <Option
                key={gear}
                label={needText[gear]}
                multiple
                selected={draft.gear?.includes(gear) ?? false}
                onPress={() =>
                  patch((current) => ({
                    gear: toggleEquipment(current.gear, gear),
                  }))
                }
              />
            ))}
            {draft.space &&
            Array.isArray(draft.gear) &&
            !hasEligiblePriorityDrill(draft, drills) ? (
              <Text
                accessibilityRole="alert"
                style={[styles.copy, { color: colors.muted }]}
              >
                {needText.setupMismatch(draft.goal ? goalLabel(draft.goal, locale) : "")}
              </Text>
            ) : null}
          </View>
        );
        break;
      case "position":
        content = (
          <View style={{ gap: 14 }}>
            <View style={styles.pitch}>
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 340 460"
                preserveAspectRatio="none"
                style={StyleSheet.absoluteFill}
              >
                <Rect
                  x={1}
                  y={1}
                  width={338}
                  height={458}
                  rx={14}
                  fill="none"
                  stroke={colors.line}
                  strokeWidth={2}
                />
                <Line x1={0} y1={230} x2={340} y2={230} stroke={colors.line} />
                <Circle cx={170} cy={230} r={65} stroke={colors.line} fill="none" />
                <Rect
                  x={104}
                  y={1}
                  width={132}
                  height={46}
                  fill="none"
                  stroke={colors.line}
                />
                <Rect
                  x={104}
                  y={413}
                  width={132}
                  height={46}
                  fill="none"
                  stroke={colors.line}
                />
              </Svg>
              {pitches.map((p, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="radio"
                  accessibilityLabel={`${p.short === "CB" ? `${p.x < 50 ? text("Left") : text("Right")} ${pitchLabel("CB", locale)}` : pitchLabel(p.short, locale)}, ${positionLabel(p.position, locale)}`}
                  aria-checked={pitchMarkerSelected(answers, p.short, p.x)}
                  accessibilityState={{
                    checked: pitchMarkerSelected(answers, p.short, p.x),
                    selected: pitchMarkerSelected(answers, p.short, p.x),
                  }}
                  onPress={() => {
                    haptic("selection");
                    patch({
                      position: p.position,
                      answers: {
                        positionDetail: p.short,
                        positionMarker:
                          p.short === "CB" ? (p.x < 50 ? "CB-L" : "CB-R") : undefined,
                      },
                    });
                  }}
                  style={[
                    styles.position,
                    { left: `${p.x}%`, top: `${p.y}%` },
                    pitchMarkerSelected(answers, p.short, p.x) && styles.positionSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.positionText,
                      pitchMarkerSelected(answers, p.short, p.x) && {
                        color: colors.background,
                      },
                    ]}
                  >
                    {pitchLabel(p.short, locale)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        );
        break;
      case "positionConfirm":
        content = (
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              minHeight: height * 0.65,
              paddingBottom: height * 0.04,
            }}
          >
            <View style={styles.positionConfirmPanel}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <CircleDot size={16} color={colors.lime} />
                <Text style={styles.tagText}>
                  {draft.position === "Still exploring"
                    ? "Your position"
                    : (draft.position ?? "Your position")}
                </Text>
              </View>
              <Copy
                style={{
                  fontFamily: "Archivo_600SemiBold",
                  fontSize: 16,
                  lineHeight: 22,
                }}
              >
                {draft.position === "Still exploring"
                  ? locale === "es"
                    ? "Explora con el balón."
                    : "Explore through ball work."
                  : locale === "es"
                    ? "Tu objetivo, adaptado a tu posición."
                    : "Your focus, shaped for your position."}
              </Copy>
              {draft.position === "Goalkeeper" ? (
                <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
                  {locale === "es"
                    ? "Control y distribución; sin programa específico de portero."
                    : "Ball work and distribution; no specialist keeper program."}
                </Copy>
              ) : null}
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={text("Continue")}
                accessibilityState={{ disabled: !ready }}
                disabled={!ready}
                reducedMotion={reducedMotionEnabled || !focused}
                onPress={advance}
                style={({ pressed }) => [
                  styles.primary,
                  !ready && styles.primaryDisabled,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={styles.primaryText}>{text("Continue")}</Text>
              </ScalePressable>
            </View>
          </View>
        );
        break;
      case "playstyle":
        content = (
          <>
            <ScrollView
              ref={playerCarousel}
              key={playerRosterKey}
              horizontal
              contentOffset={initialPlayerOffset}
              onScroll={({ nativeEvent }) =>
                selectCenteredPlayer(nativeEvent.contentOffset.x)
              }
              onScrollEndDrag={({ nativeEvent }) =>
                selectCenteredPlayer(nativeEvent.contentOffset.x)
              }
              onMomentumScrollEnd={({ nativeEvent }) =>
                selectCenteredPlayer(nativeEvent.contentOffset.x)
              }
              scrollEventThrottle={16}
              showsHorizontalScrollIndicator={false}
              style={{
                marginHorizontal: -24,
                marginTop: playerTopGap,
                flexGrow: 0,
                flexShrink: 0,
                ...(Platform.OS === "web" ? { scrollSnapType: "x mandatory" } : {}),
              }}
              contentContainerStyle={{
                paddingHorizontal: playerCardInset,
                gap: playerCardGap,
                alignItems: "stretch",
              }}
              snapToInterval={playerCardWidth + playerCardGap}
              decelerationRate="fast"
            >
              {availablePlayerStyles.map((player) => {
                const shown = presentPlayerStyle(player, locale);
                return (
                  <Pressable
                    key={player.name}
                    accessibilityRole="radio"
                    accessibilityLabel={`${player.name}. ${shown.role}. ${shown.description}. ${shown.tags.join(", ")}.`}
                    aria-checked={answers.playstyle === player.name}
                    accessibilityState={{
                      checked: answers.playstyle === player.name,
                      selected: answers.playstyle === player.name,
                    }}
                    onPress={() => {
                      const offset =
                        availablePlayerStyles.indexOf(player) *
                        (playerCardWidth + playerCardGap);
                      selectCenteredPlayer(offset);
                      playerCarousel.current?.scrollTo({
                        x: offset,
                        animated: !reducedMotionEnabled,
                      });
                    }}
                    style={[
                      styles.styleCard,
                      {
                        width: playerCardWidth,
                        height: playerCardHeight,
                        borderRadius: 28 * playerReferenceScale,
                        ...(Platform.OS === "web" ? { scrollSnapAlign: "center" } : {}),
                      },
                      answers.playstyle === player.name && { borderColor: colors.lime },
                    ]}
                  >
                    <View>
                      <Image
                        source={playerStyleImages[player.id]}
                        contentFit={
                          playerPhotoHeight < 390 * playerReferenceScale - 1
                            ? "contain"
                            : "cover"
                        }
                        contentPosition="center"
                        accessibilityLabel={template(
                          "onboarding.inspiration",
                          { name: player.name },
                          locale,
                        )}
                        style={{ width: "100%", height: playerPhotoHeight }}
                      />
                      <Svg
                        pointerEvents="none"
                        width="100%"
                        height={72}
                        style={{ position: "absolute", bottom: 0 }}
                      >
                        <Defs>
                          <LinearGradient
                            id={`photo-fade-${player.id}`}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <Stop offset="0" stopColor="#111810" stopOpacity={0} />
                            <Stop offset="0.6" stopColor="#111810" stopOpacity={0} />
                            <Stop offset="0.85" stopColor="#111810" stopOpacity={0.12} />
                            <Stop offset="1" stopColor="#111810" stopOpacity={0.38} />
                          </LinearGradient>
                        </Defs>
                        <Rect
                          width="100%"
                          height="100%"
                          fill={`url(#photo-fade-${player.id})`}
                        />
                      </Svg>
                      <View style={styles.playstylePosition}>
                        <Text style={styles.playstylePositionText}>{shown.position}</Text>
                      </View>
                      {answers.playstyle === player.name ? (
                        <View style={styles.playstyleCheck}>
                          <Check size={16} color={colors.background} />
                        </View>
                      ) : null}
                    </View>
                    <View
                      onLayout={({ nativeEvent }) => {
                        const measured = nativeEvent.layout.height;
                        setPlayerBodyHeight((previous) =>
                          Math.abs(previous - measured) < 1
                            ? previous
                            : Math.max(previous, measured),
                        );
                      }}
                      style={{
                        padding: 16 * playerReferenceScale,
                        paddingTop: 12 * playerReferenceScale,
                        gap: 6 * playerReferenceScale,
                      }}
                    >
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.playstyleName,
                          {
                            fontSize: 22 * playerReferenceScale,
                            lineHeight: 27 * playerReferenceScale,
                          },
                        ]}
                      >
                        {player.name}
                      </Text>
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        {shown.tags.map((t) => (
                          <View
                            key={t}
                            style={[
                              styles.skillPill,
                              { paddingHorizontal: 7, paddingVertical: 3 },
                            ]}
                          >
                            <Copy style={{ fontSize: 9, lineHeight: 12 }}>{t}</Copy>
                          </View>
                        ))}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        );
        break;
      case "experience":
        content = (
          <View style={{ gap: 12 }}>
            {experienceStartingRatings.map(({ level: label, trainingExperience }, i) => (
              <Option
                key={label}
                label={
                  locale === "es"
                    ? ["Principiante", "En desarrollo", "Intermedio", "Avanzado"][i]
                    : label
                }
                selected={answers.playingLevel === label}
                onPress={() => {
                  patch({
                    experience: trainingExperience,
                    answers: { playingLevel: label },
                  });
                }}
              />
            ))}
          </View>
        );
        break;
      case "measurements":
        if (measurementEntryIndex !== index) {
          content = <View />;
          break;
        }
        content = (
          <View>
            <OnboardingHeading
              text={text("Height & weight")}
              animationKey={step}
              focused={focused}
              reducedMotion={reducedMotionEnabled || !firstSceneVisit}
              style={styles.heading}
            />
            <View style={[styles.segment, { marginTop: 16 }]}>
              <ConcentricSegmentBackground
                outerRadius={8}
                inset={4}
                selectedIndex={imperial ? 1 : 0}
                interiorRadius={7}
                fill="#293128"
              />
              {[false, true].map((mode) => (
                <Pressable
                  key={String(mode)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: imperial === mode }}
                  aria-pressed={imperial === mode}
                  onPress={() => {
                    haptic("selection");
                    setImperial(mode);
                  }}
                  style={[
                    styles.segmentItem,
                    imperial === mode && {
                      backgroundColor: hasNativeConcentricCorners
                        ? "transparent"
                        : "#293128",
                    },
                  ]}
                >
                  <Copy
                    style={{
                      fontSize: 12,
                      lineHeight: 18,
                      fontFamily: "Archivo_500Medium",
                    }}
                  >
                    {mode ? text("Imperial") : text("Metric")}
                  </Copy>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 24, marginTop: 12 }}>
              <View style={{ flex: 1, alignItems: "center" }}>
                <Text style={styles.measurementLabel}>
                  {sentenceCaseLabel(text("HEIGHT"), locale)}
                </Text>
                <Text style={styles.measurementReadout}>
                  {imperial
                    ? formatImperialHeight(heightParts)
                    : answers.heightCm === undefined
                      ? "–"
                      : formatNumber(
                          displayMeasurement("height", answers.heightCm, false)!,
                          locale,
                        )}
                </Text>
                <Text style={styles.measurementUnit}>{imperial ? "ft/in" : "cm"}</Text>
                <View
                  style={{ flexDirection: "row", gap: 4, width: "100%", marginTop: 12 }}
                >
                  {imperial ? (
                    <>
                      <MeasurementWheel
                        key="height-feet"
                        kind="height"
                        label={text("Feet")}
                        unit="ft"
                        values={imperialFeet}
                        value={heightParts.feet}
                        showReadout={false}
                        formatValue={(value) => `${value}'`}
                        onChange={(value) => chooseHeightPart("feet", value)}
                        onInteractionChange={(active) => wheelInteraction("feet", active)}
                      />
                      <MeasurementWheel
                        key={`height-inches-${inchesForFeet(heightParts.feet)[0]}-${inchesForFeet(heightParts.feet).at(-1)}`}
                        kind="height"
                        label={text("Inches")}
                        unit="in"
                        values={inchesForFeet(heightParts.feet)}
                        value={heightParts.inches}
                        showReadout={false}
                        formatValue={(value) => `${value}"`}
                        onChange={(value) => chooseHeightPart("inches", value)}
                        onInteractionChange={(active) =>
                          wheelInteraction("inches", active)
                        }
                      />
                    </>
                  ) : (
                    <MeasurementWheel
                      key="height-metric"
                      kind="height"
                      label={text("Height")}
                      unit="cm"
                      values={measurementValues("height", false)}
                      value={displayMeasurement("height", answers.heightCm, false)}
                      showReadout={false}
                      onChange={chooseMetricHeight}
                      onInteractionChange={(active) => wheelInteraction("height", active)}
                    />
                  )}
                </View>
              </View>
              <View style={{ flex: 1, alignItems: "center" }}>
                <Text style={styles.measurementLabel}>
                  {sentenceCaseLabel(text("WEIGHT"), locale)}
                </Text>
                <Text style={styles.measurementReadout}>
                  {answers.weightKg === undefined
                    ? "–"
                    : formatNumber(
                        displayMeasurement("weight", answers.weightKg, imperial)!,
                        locale,
                      )}
                </Text>
                <Text style={styles.measurementUnit}>{imperial ? "lbs" : "kg"}</Text>
                <View
                  style={{
                    width: "100%",
                    height: measurementRowHeight * 3,
                    marginTop: 12,
                  }}
                >
                  <MeasurementWheel
                    key={`weight-${imperial ? "imperial" : "metric"}`}
                    kind="weight"
                    label={text("Weight")}
                    unit={imperial ? "lbs" : "kg"}
                    values={measurementValues("weight", imperial)}
                    value={displayMeasurement("weight", answers.weightKg, imperial)}
                    showReadout={false}
                    onChange={(value) =>
                      answer({
                        weightKg: canonicalMeasurement("weight", value, imperial),
                      })
                    }
                    onInteractionChange={(active) => wheelInteraction("weight", active)}
                  />
                </View>
              </View>
            </View>
          </View>
        );
        break;
      case "planComparison":
        content = (
          <OnboardingComparison
            key="bars"
            kind="bars"
            focused={focused}
            reducedMotion={reducedMotionEnabled}
          />
        );
        break;
      case "notifications":
        content = (
          <View style={{ gap: 20, paddingTop: 16 }}>
            <Text accessibilityRole="header" style={styles.notificationHeading}>
              {locale === "es" ? "Recordatorios de entrenamiento" : "Training reminders"}
            </Text>
            <View style={styles.notificationScene}>
              <View style={styles.notificationPhone}>
                <View style={styles.notificationIsland} />
              </View>
              {[
                "Your next touch",
                "Keep your week moving",
                "Your practice, your pace",
              ].map((title, i) => (
                <View
                  key={title}
                  style={[
                    styles.notificationPreview,
                    {
                      top: 72 + i * 66,
                      left: 4 + i * 10,
                      right: 4 + i * 10,
                      opacity: 1 - i * 0.3,
                    },
                  ]}
                >
                  <View style={styles.notificationAppIcon}>
                    <Footprints size={23} color={colors.lime} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.notificationPreviewTitle}>{title}</Text>
                    <Text style={styles.notificationPreviewCopy}>
                      Your Breakaway session is ready.
                    </Text>
                  </View>
                  <Text style={{ color: "#B9BABA", fontSize: 9 }}>now</Text>
                </View>
              ))}
            </View>
            {reminders.supported ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel="Remind me to train"
                accessibilityState={{ checked: remindersRequested }}
                aria-checked={remindersRequested}
                onPress={() => {
                  haptic("selection");
                  setRemindersRequested((v) => !v);
                }}
                style={styles.reminderToggle}
              >
                <Bell size={16} color={colors.lime} />
                <Copy style={{ flex: 1, fontSize: 13 }}>Remind me on training days</Copy>
                <View
                  style={[
                    styles.radio,
                    remindersRequested && {
                      backgroundColor: colors.lime,
                      borderColor: colors.lime,
                    },
                  ]}
                >
                  {remindersRequested ? (
                    <Check size={12} color={colors.background} />
                  ) : null}
                </View>
              </Pressable>
            ) : (
              <Copy muted style={{ fontSize: 12 }}>
                Reminders work in the iOS and Android app.
              </Copy>
            )}
          </View>
        );
        break;
      case "comparison":
        content = (
          <View style={{ gap: 16, paddingTop: 16 }}>
            <Animated.View style={entranceStyle(entrance[0])}>
              <Heading center>A week that works for you.</Heading>
            </Animated.View>
            <View
              style={[
                styles.comparisonColumns,
                { paddingTop: 32, gap: 42 * playerReferenceScale },
              ]}
            >
              {[
                [
                  answers.frequency === "Daily"
                    ? "Daily"
                    : answers.frequency === "A few times a week"
                      ? "A few"
                      : answers.frequency === "Once a week or less"
                        ? "≤1×"
                        : "Starting",
                  answers.frequency === "Daily"
                    ? "your rhythm"
                    : answers.frequency === "I’m just getting started"
                      ? "your rhythm"
                      : "times a week",
                  "Right now",
                ],
                [
                  answers.commitment === "Steady"
                    ? "2–3×"
                    : answers.commitment === "Serious"
                      ? "4–5×"
                      : "Every",
                  answers.commitment === "All in" ? "day you can" : "a week",
                  "Your intention",
                ],
              ].map(([value, cadence, label], i) => (
                <View
                  key={label}
                  style={{ width: 114 * playerReferenceScale, alignItems: "center" }}
                >
                  <View
                    style={[
                      styles.comparisonBar,
                      {
                        minHeight: 268 * playerReferenceScale,
                        paddingTop: 20 * playerReferenceScale,
                        paddingHorizontal: 6,
                      },
                    ]}
                  >
                    <Animated.View
                      pointerEvents="none"
                      style={[StyleSheet.absoluteFill, growingBarStyle(entrance[i + 1])]}
                    >
                      <BarFill
                        id={`answers-${i}`}
                        top={i ? "#A6FF35" : "#457425"}
                        bottom={i ? "#16B64F" : "#0E4C29"}
                      />
                    </Animated.View>
                    <Animated.Text
                      style={[
                        styles.comparisonAnswer,
                        barLabelStyle(entrance[i + 1], 268 * playerReferenceScale),
                        {
                          color: i ? colors.background : colors.white,
                          fontSize: 24 * playerReferenceScale,
                          lineHeight: 29 * playerReferenceScale,
                        },
                      ]}
                    >
                      {value}
                    </Animated.Text>
                    <Animated.View
                      style={barLabelStyle(entrance[i + 1], 268 * playerReferenceScale)}
                    >
                      <Copy
                        style={{
                          textAlign: "center",
                          color: i ? colors.background : colors.white,
                          fontSize: 12 * playerReferenceScale,
                          lineHeight: 17 * playerReferenceScale,
                        }}
                      >
                        {cadence}
                      </Copy>
                    </Animated.View>
                  </View>
                  <Copy style={[styles.comparisonLabel, { minHeight: 0 }]}>{label}</Copy>
                </View>
              ))}
            </View>
          </View>
        );
        break;
      case "brief":
        content = (
          <View style={{ gap: 16 }}>
            <View style={{ alignItems: "center" }}>
              <Tag center>Your plan brief</Tag>
            </View>
            <Heading center>Let’s turn your answers into a week.</Heading>
            <View style={[styles.panel, styles.purplePanel, { gap: 8 }]}>
              <Text style={styles.smallLabel}>You said</Text>
              <Copy style={{ fontFamily: "Archivo_500Medium" }}>
                {answers.commitment === "Steady"
                  ? "2–3 sessions a week"
                  : answers.commitment === "Serious"
                    ? "4–5 sessions a week"
                    : answers.commitment === "All in"
                      ? "Every day I can protect"
                      : "A week I can keep."}
              </Copy>
            </View>
            <View style={[styles.panel, styles.purplePanel]}>
              <Text style={[styles.smallLabel, { marginBottom: 8 }]}>Building from</Text>
              <SummaryRow label="Focus" value={draft.goal ?? ""} />
              <SummaryRow label="Position" value={draft.position ?? ""} />
              <SummaryRow
                label="Experience"
                value={answers.playingLevel ?? answers.years ?? draft.experience ?? ""}
              />
              {answers.commitment ? (
                <SummaryRow label="Intention" value={answers.commitment} />
              ) : null}
            </View>
          </View>
        );
        break;
      case "name":
        content = (
          <View style={{ gap: 24 }}>
            <OnboardingHeading
              text={text("What’s your name?")}
              animationKey={step}
              focused={focused}
              reducedMotion={reducedMotionEnabled || !firstSceneVisit}
              style={styles.heading}
            />
            <View style={{ gap: 8 }}>
              <FocusInput
                purple
                accessibilityLabel={text("Your name, optional")}
                placeholder={text("First name or nickname")}
                placeholderTextColor={colors.muted}
                value={answers.name ?? ""}
                onChangeText={(name) => answer({ name })}
                maxLength={40}
                autoCapitalize="words"
                returnKeyType="done"
                onSubmitEditing={advance}
                style={[styles.input, styles.purplePanel]}
              />
            </View>
          </View>
        );
        break;
      case "identity":
        content = (
          <View style={{ gap: 24 }}>
            <OnboardingHeading
              text={text("What’s your age range?")}
              animationKey={step}
              focused={focused}
              reducedMotion={reducedMotionEnabled || !firstSceneVisit}
              style={styles.heading}
            />
            <View style={{ gap: 12 }}>
              {(
                [
                  ["under13", "Under 13"],
                  ["13to17", "13–17"],
                  ["adult", "18 or older"],
                ] as const
              ).map(([value, label]) => (
                <Option
                  key={value}
                  label={text(label)}
                  purple
                  selected={draft.ageBand === value}
                  onPress={() => patch({ ageBand: value })}
                />
              ))}
            </View>
          </View>
        );
        break;
      case "days":
        content = (
          <View style={{ gap: 20 }}>
            <OnboardingHeading
              text={text("When will you train?")}
              animationKey={step}
              focused={focused}
              reducedMotion={reducedMotionEnabled || !firstSceneVisit}
              style={styles.heading}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 4, flexGrow: 1 }}
            >
              {days.map((day) => (
                <Pressable
                  key={day}
                  accessibilityRole="checkbox"
                  accessibilityLabel={weekdayLabel(day, locale)}
                  accessibilityState={{ checked: !!draft.days?.includes(day) }}
                  aria-checked={!!draft.days?.includes(day)}
                  onPress={() => {
                    haptic("selection");
                    patch({
                      days: draft.days?.includes(day)
                        ? draft.days.filter((d) => d !== day)
                        : [...(draft.days ?? []), day],
                    });
                  }}
                  style={[
                    styles.day,
                    draft.days?.includes(day) && {
                      backgroundColor: colors.lime,
                      borderColor: colors.lime,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      draft.days?.includes(day) && { color: colors.background },
                    ]}
                  >
                    {weekdayLabel(day, locale).slice(0, 1)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            {draft.days?.length ? (
              <>
                <Text style={[styles.smallLabel, { marginTop: 8 }]}>
                  {sentenceCaseLabel(text("TIME PER SESSION"), locale)}
                </Text>
                {[15, 20, 30].map((minutes) => (
                  <Option
                    key={minutes}
                    label={countLabel(minutes, "minutes", locale)}
                    selected={draft.minutes === minutes}
                    onPress={() => patch({ minutes })}
                  />
                ))}
              </>
            ) : null}
            {!draft.days?.length ? (
              <Copy muted style={{ fontSize: 13 }}>
                {text("Pick at least one day.")}
              </Copy>
            ) : null}
          </View>
        );
        break;
      case "schedule":
        content = (
          <View style={{ gap: 18 }}>
            <View style={{ alignItems: "center" }}>
              <Tag center>Your week</Tag>
            </View>
            <Heading center>What’s already in it?</Heading>
            <Copy muted style={{ textAlign: "center" }}>
              Optional notes for your week. Your practice days stay as chosen.
            </Copy>
            <View style={[{ gap: 7 }]}>
              {days.map((day) => (
                <View key={day}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${day}, ${answers.week?.[day]?.activity ?? "Choose an activity"}`}
                    accessibilityState={{ expanded: expandedDay === day }}
                    aria-expanded={expandedDay === day}
                    onPress={() => {
                      haptic("selection");
                      setExpandedDay(expandedDay === day ? null : day);
                    }}
                    style={styles.scheduleRow}
                  >
                    <Copy
                      style={{
                        width: 38,
                        fontSize: 12,
                        fontFamily: "Archivo_600SemiBold",
                        color:
                          answers.week?.[day] && answers.week[day]?.activity !== "Rest"
                            ? colors.lime
                            : colors.muted,
                      }}
                    >
                      {day}
                    </Copy>
                    <View style={styles.scheduleBlock}>
                      <Copy muted={!answers.week?.[day]} style={{ flex: 1 }}>
                        {answers.week?.[day]?.activity ?? "Choose activity"}
                      </Copy>
                      <Copy muted style={{ fontSize: 12 }}>
                        {answers.week?.[day]?.time ?? ""}
                      </Copy>
                      <ChevronDown size={15} color={colors.muted} />
                    </View>
                  </Pressable>
                  {expandedDay === day ? (
                    <View style={{ gap: 6, paddingBottom: 14, paddingTop: 4 }}>
                      {weekActivities.map((activity) => (
                        <Option
                          key={activity}
                          label={activity}
                          selected={answers.week?.[day]?.activity === activity}
                          onPress={() => {
                            answer({ week: { ...answers.week, [day]: { activity } } });
                            if (activity === "Rest") setExpandedDay(null);
                          }}
                        />
                      ))}
                      {answers.week?.[day]?.activity &&
                      answers.week[day]?.activity !== "Rest" ? (
                        <FocusInput
                          purple
                          accessibilityLabel={`${day} time, optional, 24-hour format`}
                          placeholder="Time · HH:MM (optional)"
                          placeholderTextColor={colors.muted}
                          value={answers.week[day]?.time ?? ""}
                          maxLength={5}
                          keyboardType="numbers-and-punctuation"
                          onChangeText={(time) =>
                            answer({
                              week: {
                                ...answers.week,
                                [day]: { activity: answers.week![day]!.activity, time },
                              },
                            })
                          }
                          style={[styles.input, styles.purplePanel]}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
            {invalidWeekTime ? (
              <Copy style={{ fontSize: 12, color: "#FFBBB4" }}>
                Use HH:MM, for example 18:00, or leave the time blank.
              </Copy>
            ) : null}
            <View
              style={[
                styles.purplePanel,
                { borderWidth: 1, flexDirection: "row", paddingVertical: 16 },
              ]}
            >
              {[
                [
                  Footprints,
                  Object.values(answers.week ?? {}).filter(
                    (entry) =>
                      entry?.activity === "Team training" ||
                      entry?.activity === "Other training",
                  ).length,
                  "noted sessions",
                  colors.lime,
                ],
                [CircleDot, matchCount, "matches", "#EF695D"],
                [
                  CalendarDays,
                  Object.values(answers.week ?? {}).filter(
                    (entry) => entry?.activity === "Rest",
                  ).length,
                  "rest",
                  colors.muted,
                ],
              ].map(([Icon, count, label, tint]) => {
                const SummaryIcon = Icon as typeof Target;
                return (
                  <View
                    key={String(label)}
                    style={{ flex: 1, alignItems: "center", gap: 5 }}
                  >
                    <SummaryIcon size={16} color={String(tint)} />
                    <Text style={[styles.cardTitle, { fontSize: 24, lineHeight: 28 }]}>
                      {String(count)}
                    </Text>
                    <Copy muted style={{ fontSize: 11, lineHeight: 16 }}>
                      {label === "noted sessions" && count === 1
                        ? "noted session"
                        : label === "matches" && count === 1
                          ? "match"
                          : String(label)}
                    </Copy>
                  </View>
                );
              })}
            </View>
          </View>
        );
        break;
      case "duration":
        content = (
          <View style={{ gap: 14 }}>
            {[15, 20, 30].map((minutes) => (
              <Option
                key={minutes}
                label={countLabel(minutes, "minutes", locale)}
                selected={draft.minutes === minutes}
                onPress={() => patch({ minutes })}
              />
            ))}
            <Copy muted>
              {locale === "es" ? "Incluye calentamiento" : "Warm-up included"}
            </Copy>
          </View>
        );
        break;
      case "space":
        content = (
          <View style={{ gap: 14 }}>
            {["Small space", "Open space"].map((space) => (
              <Option
                key={space}
                label={space}
                sub={
                  space === "Small space"
                    ? "Room for close control"
                    : "Room to move and turn"
                }
                selected={draft.space === space}
                onPress={() => patch({ space })}
              />
            ))}
          </View>
        );
        break;
      case "aspirations":
        content = (
          <View style={{ gap: 10 }}>
            <Heading center>Choose your goals</Heading>
            <Copy muted style={{ textAlign: "center", marginBottom: 12 }}>
              What matters to you? Select any, or skip.
            </Copy>
            {aspirations.map((label, i) => (
              <Option
                key={label}
                label={label}
                multiple
                icon={[Zap, Flame, CircleDot, Brain, Heart, Star, TrendingUp][i]}
                color={
                  [
                    "#246B2E",
                    "#801C2B",
                    "#42424F",
                    "#59276F",
                    "#216A5C",
                    "#896B15",
                    "#741B57",
                  ][i]
                }
                selected={!!answers.aspirations?.includes(label)}
                onPress={() =>
                  answer({
                    aspirations: answers.aspirations?.includes(label)
                      ? answers.aspirations.filter((a) => a !== label)
                      : [...(answers.aspirations ?? []), label],
                  })
                }
              />
            ))}
          </View>
        );
        break;
      case "allergies":
        content = (
          <View style={{ gap: 10 }}>
            <Heading center>Anything you can’t eat?</Heading>
            <Copy muted style={{ textAlign: "center", marginTop: 4, marginBottom: 16 }}>
              An optional personal reminder. We don’t generate meals or check ingredients.
            </Copy>
            {allergyOptions.map((label) => (
              <Option
                key={label}
                label={label}
                multiple
                selected={!!answers.allergies?.includes(label)}
                onPress={() =>
                  answer({
                    allergies:
                      label === "None of these"
                        ? [label]
                        : answers.allergies?.includes(label)
                          ? answers.allergies.filter((a) => a !== label)
                          : [
                              ...(answers.allergies ?? []).filter(
                                (a) => a !== "None of these",
                              ),
                              label,
                            ],
                  })
                }
              />
            ))}
          </View>
        );
        break;
      case "fuel":
        content = (
          <View style={{ gap: 24, paddingTop: 8 }}>
            <Tag>Your fuel checklist</Tag>
            <Heading>Keep the basics close.</Heading>
            <View style={[styles.assessmentPanel, { gap: 8, paddingVertical: 20 }]}>
              <Text style={styles.smallLabel}>Your routine</Text>
              <Copy style={styles.cardTitle}>{answers.diet ?? "Your familiar food"}</Copy>
              <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
                {answers.foodSource ?? "Your usual meals, around your practice."}
              </Copy>
            </View>
            <View style={{ gap: 8 }}>
              <Copy style={{ fontFamily: "Archivo_600SemiBold" }}>Practice day</Copy>
              <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
                Keep water within reach. Plan around your usual meals.
              </Copy>
            </View>
            <View
              style={{ flexDirection: "row", gap: 9, justifyContent: "space-between" }}
            >
              {[
                [Droplets, "WATER"],
                [Utensils, "MEALS"],
                [CircleDot, "ROUTINE"],
                [Shield, "INGREDIENTS"],
              ].map(([Icon, label]) => {
                const FuelIcon = Icon as typeof Target;
                return (
                  <View
                    key={String(label)}
                    style={{ flex: 1, alignItems: "center", gap: 8 }}
                  >
                    <View
                      style={{
                        width: "100%",
                        aspectRatio: 1,
                        borderWidth: 3,
                        borderRadius: 100,
                        borderColor: colors.lime,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: "#10180ECC",
                      }}
                    >
                      <FuelIcon size={25} color={colors.white} />
                    </View>
                    <Text
                      style={{
                        fontFamily: "Archivo_600SemiBold",
                        fontSize: 8,
                        lineHeight: 12,
                        color: colors.muted,
                      }}
                    >
                      {String(label)}
                    </Text>
                  </View>
                );
              })}
            </View>
            <Copy muted style={{ fontSize: 12, lineHeight: 19 }}>
              {answers.allergies?.length && !answers.allergies.includes("None of these")
                ? `Your reminder: ${answers.allergies.join(", ")}. Check ingredients yourself.`
                : "Check ingredients and your own dietary needs."}
            </Copy>
            <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
              A personal checklist. No calorie targets or meal plan.
            </Copy>
          </View>
        );
        break;
      case "assessment":
        content = (
          <View style={{ gap: 16, paddingTop: 8 }}>
            <Tag>Your answers</Tag>
            <Heading>Your starting point{greeting}.</Heading>
            <View style={styles.assessmentPanel}>
              {[
                ["Position", draft.position],
                ["Level", answers.level],
                ["Experience", answers.years ?? draft.experience],
                [
                  "Build",
                  answers.heightCm || answers.weightKg
                    ? [
                        answers.heightCm ? `${Math.round(answers.heightCm)} cm` : null,
                        answers.weightKg ? `${Math.round(answers.weightKg)} kg` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "Not shared",
                ],
                [
                  "Availability",
                  `${draft.days?.length ?? 0} days · ${draft.minutes ?? "—"} min`,
                ],
                ["Focus", draft.goal],
                ["Blocker", answers.blocker],
              ].map(([label, value], rowIndex) => (
                <Animated.View
                  key={label}
                  style={{
                    flexDirection: "row",
                    gap: 9,
                    alignItems: "center",
                    minHeight: 27,
                    ...entranceStyle(entrance[rowIndex + 1], 10),
                  }}
                >
                  <Check size={13} color={colors.lime} />
                  <Copy muted style={{ flex: 1, fontSize: 12, lineHeight: 18 }}>
                    {label}
                  </Copy>
                  <Copy
                    style={{
                      maxWidth: "62%",
                      textAlign: "right",
                      fontSize: 12,
                      lineHeight: 18,
                    }}
                  >
                    {value ?? "Not answered"}
                  </Copy>
                </Animated.View>
              ))}
            </View>
            <Copy muted style={{ fontSize: 13, lineHeight: 20 }}>
              Your experience sets your starting card ratings. Skill tests are optional.
            </Copy>
          </View>
        );
        break;
      case "strengths":
        content = (
          <View style={{ gap: 16, paddingTop: 8 }}>
            <Tag>Your foundation</Tag>
            <Heading>This is what your plan is built on.</Heading>
            <Copy muted style={{ fontSize: 13, lineHeight: 20 }}>
              A focus you chose. A week you can repeat.
            </Copy>
            {[
              [
                "Your focus",
                draft.goal ?? "Your first focus",
                answers.playstyle
                  ? `Inspired by ${answers.playstyle}. ${answers.ambition ?? ""}`
                  : (answers.ambition ?? "A clear place to begin."),
              ],
              [
                "Your week",
                `${draft.days?.length ?? 0} days · ${draft.minutes ?? "—"} minutes`,
                draft.days?.join(" · ") ?? "Your chosen training days.",
              ],
            ].map(([label, value, detail]) => (
              <View
                key={label}
                style={[styles.assessmentPanel, { gap: 12, minHeight: 112 }]}
              >
                <Text style={styles.smallLabel}>{label}</Text>
                <Copy style={styles.cardTitle}>{value}</Copy>
                <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
                  {detail}
                </Copy>
              </View>
            ))}
            <View style={[styles.assessmentPanel, { gap: 8 }]}>
              <Text style={styles.smallLabel}>Your setup</Text>
              <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
                {draft.space} · {["Ball", ...(draft.gear ?? [])].join(" · ")}
              </Copy>
            </View>
          </View>
        );
        break;
      case "growth":
        content = (
          <OnboardingComparison
            key="journey"
            kind="journey"
            focused={focused}
            reducedMotion={reducedMotionEnabled}
          />
        );
        break;
      case "snapshot":
        content = (
          <View style={{ gap: 16 }}>
            <Text
              accessibilityRole="header"
              style={[
                styles.heading,
                { fontSize: 24, lineHeight: 30, textAlign: "center" },
              ]}
            >
              Your Breakaway card
            </Text>
            <Copy muted style={{ textAlign: "center" }}>
              Choose your look.
            </Copy>
            <View style={{ paddingTop: 28, paddingBottom: 10 }}>
              <OnboardingPlayerCard
                name={name}
                position={
                  answers.positionDetail
                    ? pitchLabel(answers.positionDetail, locale)
                    : draft.position
                      ? positionLabel(draft.position, locale)
                      : "—"
                }
                look={answers.snapshotStyle}
                ratings={ratings}
                startingRating={startingRating}
                startingStats={startingStats}
                active={focused && step === "snapshot"}
              />
            </View>
            <Copy muted style={{ textAlign: "center", fontSize: 12 }}>
              {playerCardStatus(
                ratings.coverage,
                locale,
                startingStats ? undefined : startingRating,
              )}
            </Copy>
            <Text style={styles.smallLabel}>Choose your look · optional</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            >
              {snapshotStyles.map((label) => (
                <Pressable
                  key={label}
                  accessibilityRole="radio"
                  accessibilityLabel={`${label} snapshot style`}
                  aria-checked={answers.snapshotStyle === label}
                  accessibilityState={{
                    checked: answers.snapshotStyle === label,
                    selected: answers.snapshotStyle === label,
                  }}
                  onPress={() => {
                    haptic("selection");
                    answer({ snapshotStyle: label });
                  }}
                  style={{
                    minHeight: 127,
                    width: 86,
                    borderWidth: 1,
                    borderColor:
                      answers.snapshotStyle === label ? colors.lime : "#FFFFFF18",
                    borderRadius: 12,
                    backgroundColor: "#FFFFFF04",
                    padding: 7,
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <View style={{ width: 70, height: 91 }}>
                    <PlayerCardFinish look={label} />
                    {answers.snapshotStyle === label && (
                      <View
                        style={{
                          position: "absolute",
                          top: 0,
                          right: -4,
                          backgroundColor: colors.lime,
                          borderRadius: 12,
                          padding: 2,
                        }}
                      >
                        <Check size={14} color={colors.background} />
                      </View>
                    )}
                  </View>
                  <Copy style={{ fontSize: 11, lineHeight: 16 }}>{label}</Copy>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        );
        break;
      case "makingPlan":
        content = (
          <OnboardingPlanBuild
            active={focused && ready && step === "makingPlan"}
            reducedMotion={reducedMotionEnabled}
            locale={locale}
            topInset={inset.top}
            name={answers.name}
            details={{
              profile: experienceLabel(draft.experience ?? "", locale),
              position: draft.position ? positionLabel(draft.position, locale) : "",
              focus: draft.goal ? goalLabel(draft.goal, locale) : "",
              setup: [
                spaceLabel(draft.space ?? "Small space", locale),
                locale === "es" ? "balón" : "ball",
                ...(draft.gear ?? []).map((gear) => gearLabel(gear, locale)),
              ].join(" · "),
              week: draft.days?.map((day) => weekdayLabel(day, locale)).join(" / ") ?? "",
              session: countLabel(draft.minutes ?? 15, "minutes", locale),
            }}
            onComplete={() => {
              if (
                mounted.current &&
                focus.current &&
                foreground.current &&
                currentIndex.current === index &&
                planPreview
              )
                goTo(adjacentFlowStepIndex(index, liveDraft.current, 1, replay));
            }}
          />
        );
        break;
      case "account":
        content = (
          <OnboardingSignIn
            ref={accountSignIn}
            verified={accountReady}
            onContinue={() => {
              if (
                mounted.current &&
                focus.current &&
                foreground.current &&
                currentIndex.current === index &&
                currentAccountReady()
              )
                goTo(adjacentFlowStepIndex(index, liveDraft.current, 1, replay));
            }}
          />
        );
        break;
      case "beforeStart":
        content = (
          <OnboardingAcknowledgement
            value={acknowledgement}
            ageBand={draft.ageBand}
            coachChoice={coachChoice}
            busy={savingCoachChoice}
            onCoachToggle={(key) => {
              if (checkingCoachPermission.current) return;
              haptic("selection");
              setCoachPermissionNotice(null);
              setCoachChoice((current) =>
                key === "allowOpenAi"
                  ? { allowOpenAi: !current.allowOpenAi, savedTrainingAllowed: false }
                  : { ...current, savedTrainingAllowed: !current.savedTrainingAllowed },
              );
            }}
            locale={locale}
            colors={colors}
            onToggle={(key) => {
              if (checkingCoachPermission.current) return;
              haptic("selection");
              setAcknowledgement((current) => ({ ...current, [key]: !current[key] }));
            }}
          />
        );
        break;
      case "plan":
        content = (
          <View style={{ gap: 24 }}>
            <View style={{ gap: 8 }}>
              <OnboardingHeading
                text={template("onboarding.session", {}, locale)}
                animationKey={step}
                focused={focused}
                reducedMotion={reducedMotionEnabled || !firstSceneVisit}
                style={styles.heading}
              />
              <Copy muted>
                {countLabel(draft.minutes ?? 15, "minutes", locale)} ·{" "}
                {draft.goal ? goalLabel(draft.goal, locale) : ""} ·{" "}
                {draft.days?.map((day) => weekdayLabel(day, locale)).join(" / ")}
              </Copy>
            </View>
            <View style={[styles.panel, { gap: 12 }]}>
              <Copy style={styles.smallLabel}>
                {locale === "es" ? "Tu semana" : "Your week"}
              </Copy>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {days.map((day) => {
                  const planned = draft.days?.includes(day);
                  return (
                    <View
                      key={day}
                      style={{
                        flex: 1,
                        alignItems: "center",
                        gap: 8,
                        paddingVertical: 12,
                        borderRadius: 8,
                        backgroundColor: planned ? colors.selected : "transparent",
                      }}
                    >
                      <Copy
                        style={{
                          fontSize: 11,
                          color: planned ? colors.white : colors.muted,
                        }}
                      >
                        {weekdayLabel(day, locale)}
                      </Copy>
                      {planned ? (
                        <Check size={16} color={colors.lime} />
                      ) : (
                        <View
                          style={{
                            width: 16,
                            height: 16,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <View
                            style={{
                              width: 4,
                              height: 4,
                              borderRadius: 2,
                              backgroundColor: colors.line,
                            }}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
            <View style={{ gap: 12 }}>
              <Copy style={styles.cardTitle}>
                {locale === "es" ? "Tu próxima sesión" : "Your next session"}
              </Copy>
              {planPreview?.date ? (
                <Copy muted>
                  {formatDate(planPreview.date, locale, {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                  })}
                </Copy>
              ) : (
                <Copy muted>
                  {locale === "es"
                    ? "No hay una sesión programada en las próximas semanas."
                    : "No session is scheduled in the coming weeks."}
                </Copy>
              )}
              {planPreview?.session?.warmup ? (
                <Copy style={styles.smallLabel}>
                  {sentenceCaseLabel(text("WARM-UP · 2 MINUTES"), locale)}
                </Copy>
              ) : null}
              {ids.map((id) => {
                const drill = drills.find((item) => item.id === id);
                return drill ? (
                  <View
                    key={id}
                    style={[
                      styles.panel,
                      {
                        flexDirection: "row",
                        gap: 16,
                        padding: 16,
                        alignItems: "center",
                      },
                    ]}
                  >
                    <DrillArtwork drill={drill} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Copy style={{ fontFamily: "Archivo_600SemiBold" }}>
                        {drillName(drill, locale)}
                      </Copy>
                      <Copy muted style={{ fontSize: 12, lineHeight: 18 }}>
                        {trainingDrillMinutes(
                          planPreview?.session?.duration ?? 0,
                          locale,
                        )}{" "}
                        · {presentDrill(drill, locale).cue}
                      </Copy>
                    </View>
                  </View>
                ) : null;
              })}
            </View>
            {reminders.supported ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={text("Remind me on my training days")}
                accessibilityState={{ checked: remindersRequested }}
                aria-checked={remindersRequested}
                onPress={() => {
                  haptic("selection");
                  setRemindersRequested((value) => !value);
                }}
                style={styles.reminderToggle}
              >
                <Bell size={18} color={colors.lime} strokeWidth={1.5} />
                <Copy style={{ flex: 1, fontSize: 13 }}>
                  {text("Remind me on my training days")}
                </Copy>
                <View
                  style={[
                    styles.radio,
                    remindersRequested && {
                      backgroundColor: colors.lime,
                      borderColor: colors.lime,
                    },
                  ]}
                >
                  {remindersRequested ? (
                    <Check size={12} color={colors.background} />
                  ) : null}
                </View>
              </Pressable>
            ) : null}
          </View>
        );
        break;
    }
  const editorialStages = {
    assessment: [0, 0, 0, 8],
    strengths: [0, 0, 0, 1, 2, 3],

    fuel: [0, 0, 1, 2, 3, 4, 5],
  }[step as "assessment" | "strengths" | "fuel"];
  if (editorialStages && isValidElement<{ children?: React.ReactNode }>(content)) {
    content = cloneElement(
      content,
      undefined,
      Children.toArray(content.props.children).map((child, childIndex) => (
        <Animated.View
          key={isValidElement(child) ? (child.key ?? childIndex) : childIndex}
          style={entranceStyle(entrance[editorialStages[childIndex] ?? 0])}
        >
          {child}
        </Animated.View>
      )),
    );
  }
  const secondaryLabel =
    step === "beforeStart" && (draft.ageBand === "adult" || draft.ageBand === "13to17")
      ? consentCopy.notNow
      : secondaryActionForStep(step);
  const canSkip = secondaryLabel !== null;
  const buttonLabel =
    step === "beforeStart"
      ? savingCoachChoice
        ? consentCopy.saving
        : coachPermissionNotice
          ? consentCopy.continueWithoutCoach
          : onboardingCoachAllowed(draft.ageBand, coachChoice)
            ? consentCopy.allowAction
            : consentCopy.continueAction
      : step === "diet" || step === "allergies" || step === "comparison"
        ? text("Next")
        : step === "assessment"
          ? text("Show me")
          : step === "strengths"
            ? text("Now the harder part")
            : step === "growth"
              ? text("Continue")
              : step === "fuel"
                ? text("Let’s build it")
                : step === "welcome"
                  ? text("Get started")
                  : step === "intro"
                    ? text("I’m ready")
                    : step === "plan"
                      ? text("Continue")
                      : step === "brief"
                        ? text("Yes, let’s go!")
                        : step === "aspirations"
                          ? text("Confirm")
                          : step === "commitment"
                            ? "Lock it in"
                            : step === "schedule"
                              ? "Save my week"
                              : text("Continue");
  const showTitle = !!title;
  const currentScene = (
    <View style={{ flex: 1 }}>
      {step === "playstyle" ? (
        <View
          style={{
            paddingHorizontal: 24,
            paddingTop: 12,
          }}
        >
          <OnboardingHeading
            text={text("Who inspires your game?")}
            animationKey={step}
            focused={focused}
            reducedMotion={reducedMotionEnabled || !firstSceneVisit}
            style={styles.heading}
          />
        </View>
      ) : null}
      {step === "playstyle" ? (
        <View
          style={{ flex: 1, paddingHorizontal: 24 }}
          onLayout={({ nativeEvent }) =>
            setPlayerViewportHeight(nativeEvent.layout.height)
          }
        >
          {content}
        </View>
      ) : (
        <ScrollView
          key={step}
          scrollEnabled={step !== "measurements" || activeMeasurementWheel === null}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { flexGrow: 1 },
            (step === "welcome" || step === "measurements") && { paddingTop: 0 },
            title?.[0].startsWith("Question #") && { paddingHorizontal: 36 },
            purpleScreen && {
              paddingHorizontal: 20,
              paddingTop:
                step === "days" || step === "schedule" || step === "brief" ? 0 : 28,
            },
            automatic && !canSkip && { paddingBottom: Math.max(inset.bottom, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {showTitle ? (
            <View style={{ gap: 10, marginBottom: 24, paddingTop: 6 }}>
              <OnboardingHeading
                text={title![0]}
                animationKey={step}
                focused={focused}
                reducedMotion={reducedMotionEnabled || !firstSceneVisit}
                style={styles.heading}
              />
              {title![1] ? (
                <Copy muted style={{ fontSize: 13, lineHeight: 19 }}>
                  {title![1]}
                </Copy>
              ) : null}
            </View>
          ) : null}
          {content}
          {step === "beforeStart" && !accountReady ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => goTo(flowSteps.indexOf("account"))}
              style={{ minHeight: 48, paddingVertical: 12 }}
            >
              <Copy style={{ color: colors.lime }}>
                {locale === "es"
                  ? "Inicia sesión para continuar con tu plan"
                  : "Sign in to continue with your plan"}
              </Copy>
            </Pressable>
          ) : null}
          {step === "beforeStart" && account.sessionPersistenceIssue ? (
            <Text accessibilityRole="alert" style={styles.consentNotice}>
              {accountEntryCopy(locale).sessionNotSaved}
            </Text>
          ) : null}
          {step === "beforeStart" && coachPermissionNotice ? (
            <Text accessibilityRole="alert" style={styles.consentNotice}>
              {coachPermissionNotice}
            </Text>
          ) : null}
        </ScrollView>
      )}
      {step !== "positionConfirm" &&
      step !== "makingPlan" &&
      step !== "account" &&
      (!automatic || canSkip) ? (
        <View
          onLayout={({ nativeEvent }) => {
            if (currentIndex.current !== index) return;
            const height = nativeEvent.layout.height;
            setFooterMeasure((previous) =>
              previous.index === index && previous.height === height
                ? previous
                : { index, height },
            );
          }}
          style={[
            styles.footer,
            { paddingBottom: Math.max(inset.bottom, 16) },
            (purpleScreen || step === "notifications" || step === "comparison") && {
              backgroundColor: "transparent",
            },
            (step === "welcome" || step === "intro") && {
              backgroundColor: "transparent",
            },
          ]}
        >
          {!automatic ? (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={buttonLabel}
              accessibilityState={{ disabled: !ready }}
              aria-disabled={!ready}
              disabled={!ready}
              reducedMotion={reducedMotionEnabled || !focused}
              onPress={advance}
              style={({ pressed }) => [
                styles.primary,
                (step === "level" || step === "commitment") && {
                  minHeight: 54,
                  paddingVertical: 7,
                },
                purpleScreen && styles.purplePrimary,
                step === "comparison" && { backgroundColor: colors.white },
                !ready && styles.primaryDisabled,
                purpleScreen && !ready && styles.purplePrimaryDisabled,
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={{ alignItems: "center" }}>
                <Text
                  style={[
                    styles.primaryText,
                    purpleScreen && { color: colors.white },
                    !ready && { color: colors.muted },
                  ]}
                >
                  {buttonLabel}
                </Text>
                {!ready && (step === "level" || step === "commitment") ? (
                  <Text
                    style={{
                      fontFamily: "Archivo_400Regular",
                      fontSize: 10,
                      lineHeight: 13,
                      color: colors.muted,
                    }}
                  >
                    {step === "level"
                      ? text("Tap the one that fits")
                      : text("Pick your level to continue")}
                  </Text>
                ) : null}
              </View>
              {!purpleScreen &&
              step !== "measurements" &&
              step !== "level" &&
              step !== "commitment" ? (
                <ArrowRight size={20} color={ready ? colors.background : colors.muted} />
              ) : null}
            </ScalePressable>
          ) : null}
          {canSkip ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={secondaryLabel ?? undefined}
              accessibilityState={{ disabled: step === "beforeStart" && !ready }}
              disabled={step === "beforeStart" && !ready}
              onPress={() => {
                if (step === "beforeStart") {
                  void finishWithCoachChoice(false);
                  return;
                }
                if (step === "notifications") setRemindersRequested(false);
                if (step === "measurements") {
                  setDraft((current) =>
                    patchFlowDraft(current, {
                      answers: { heightCm: undefined, weightKg: undefined },
                    }),
                  );
                }
                advance();
              }}
              style={styles.skip}
            >
              <Copy muted style={{ fontSize: 13 }}>
                {secondaryLabel}
              </Copy>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
  scene.current = currentScene;
  const footerHeight =
    step !== "positionConfirm" &&
    step !== "makingPlan" &&
    step !== "account" &&
    (!automatic || canSkip)
      ? footerMeasure.index === index
        ? footerMeasure.height
        : Math.max(inset.bottom, 16) + 12 + 56 + (canSkip ? 46 : 0)
      : 0;
  const crossfadingScene = outgoing?.motion.kind === "crossfade";
  const enteringIntro =
    crossfadingScene && step === "intro" && flowSteps[outgoing.index] === "welcome";
  const leavingIntro = crossfadingScene && step === "frequency";
  return (
    <KeyboardAvoidingView
      style={[
        styles.root,
        step === "makingPlan" && { paddingTop: inset.top },
        purpleScreen && { backgroundColor: "#190D26" },
        (step === "notifications" || step === "comparison") && {
          backgroundColor: "#101113",
        },
      ]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar style="light" />
      {step === "welcome" || enteringIntro ? (
        <Animated.View
          key="welcome-background"
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: enteringIntro
                ? slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
                : 1,
            },
          ]}
        >
          <WelcomeBackground focused={focused} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "#080F0B55" }]} />
        </Animated.View>
      ) : null}
      {step === "positionConfirm" ? (
        <PositionConfirmationBackground focused={focused} />
      ) : null}
      {(photoScreen && step !== "welcome" && step !== "positionConfirm") ||
      leavingIntro ? (
        <Animated.View
          key="editorial-background"
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: leavingIntro
                ? slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
                : enteringIntro
                  ? slide
                  : 1,
            },
          ]}
        >
          <Image
            source={photo}
            contentFit="cover"
            contentPosition={{ left: "50%", top: "50%" }}
            style={[StyleSheet.absoluteFill, { opacity: 0.55 }]}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "#080F0B44" }]} />
        </Animated.View>
      ) : null}
      {step !== "makingPlan" ? (
        <View
          style={{
            paddingTop: inset.top + 8,
            paddingHorizontal: 12,
            paddingBottom: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            minHeight: inset.top + 56,
          }}
        >
          {step === "welcome" ? (
            <Text style={[styles.brand, { flex: 1, paddingLeft: 12 }]}>
              break<Text style={{ color: colors.lime }}>away</Text>
            </Text>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={text("Back")}
                onPress={goBack}
                style={styles.iconButton}
              >
                <ArrowLeft size={23} color={colors.white} />
              </Pressable>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={template(
                  "onboarding.progress",
                  { index: activeIndex, total: activeFlowSteps.length - 1 },
                  locale,
                )}
                accessibilityValue={{
                  min: 0,
                  max: activeFlowSteps.length - 1,
                  now: activeIndex,
                }}
                style={{ flex: 1, flexDirection: "row", gap: 5 }}
              >
                {activeFlowSteps.slice(1).map((item, segment) => (
                  <View
                    key={item}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: segment < activeIndex ? colors.lime : "#35432F",
                    }}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      ) : null}
      <View style={{ flex: 1, overflow: "hidden" }}>
        {(outgoing
          ? [
              { index: outgoing.index, node: outgoing.node, old: true },
              { index, node: currentScene, old: false },
            ]
          : [{ index, node: currentScene, old: false }]
        ).map((item) => (
          <Animated.View
            key={item.index}
            pointerEvents={outgoing ? "none" : "auto"}
            accessibilityElementsHidden={!!outgoing}
            importantForAccessibility={outgoing ? "no-hide-descendants" : "auto"}
            aria-hidden={!!outgoing}
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: crossfadingScene
                  ? slide.interpolate({
                      inputRange: [0, 1],
                      outputRange: item.old ? [1, 0] : [0, 1],
                    })
                  : 1,
                transform: [
                  {
                    translateX:
                      outgoing && !crossfadingScene
                        ? slide.interpolate({
                            inputRange: [0, 1],
                            outputRange: item.old
                              ? [0, -outgoing.direction * width]
                              : [outgoing.direction * width, 0],
                          })
                        : 0,
                  },
                ],
              },
            ]}
          >
            {item.node}
          </Animated.View>
        ))}
      </View>
      {feedback ? (
        <OnboardingFeedbackToast
          message={presentedFeedback!}
          reducedMotion={reducedMotionEnabled}
          bottom={Math.max(footerHeight, Math.max(inset.bottom, 16)) + 12}
          onHidden={() =>
            setFeedback((current) => (current === feedback ? null : current))
          }
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}
export function ReplayOnboarding({ navigation }: { navigation: any }) {
  const focused = useIsFocused();
  return <Onboarding replay focused={focused} onComplete={() => navigation.goBack()} />;
}

const styles = StyleSheet.create({
  assessmentPanel: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 16,
  },
  notificationHeading: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
    color: colors.white,
  },
  notificationScene: { height: 300, marginTop: 8, marginHorizontal: 12 },
  notificationPhone: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 26,
    right: 26,
    borderWidth: 2,
    borderColor: "#353739",
    borderRadius: 44,
    backgroundColor: "#0F1012",
    boxShadow: "0 -2px 3px rgba(255,255,255,0.06)",
  },
  notificationIsland: {
    height: 19,
    width: 76,
    borderRadius: 12,
    backgroundColor: "#0B0C0E",
    alignSelf: "center",
    marginTop: 12,
  },
  notificationPreview: {
    position: "absolute",
    minHeight: 61,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#292A2B",
    borderRadius: 17,
    padding: 12,
    boxShadow: "0 8px 16px rgba(0,0,0,0.16)",
  },
  notificationAppIcon: {
    height: 33,
    width: 33,
    borderRadius: 7,
    backgroundColor: "#0A100B",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationPreviewTitle: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 11,
    lineHeight: 15,
    color: colors.white,
  },
  notificationPreviewCopy: {
    fontFamily: "Archivo_400Regular",
    fontSize: 10,
    lineHeight: 14,
    color: "#D1D3D2",
  },
  reminderToggle: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    minHeight: 44,
    paddingHorizontal: 12,
  },
  measurementTitle: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 0,
    color: colors.white,
    textAlign: "center",
  },
  measurementLabel: {
    fontFamily: "Archivo_500Medium",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    color: colors.muted,
  },
  measurementReadout: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 36,
    lineHeight: 42,
    color: colors.white,
    marginTop: 2,
  },
  measurementUnit: {
    fontFamily: "Archivo_500Medium",
    fontSize: 12,
    lineHeight: 18,
    color: colors.lime,
    marginTop: 1,
  },
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: 24,
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 24,
    lineHeight: 32,
    color: colors.white,
    letterSpacing: -0.8,
  },
  progressRow: {
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingBottom: 12,
  },
  iconButton: { height: 48, width: 48, justifyContent: "center", alignItems: "center" },
  progressTrack: {
    height: 3,
    flex: 1,
    backgroundColor: "#263226",
    borderRadius: 2,
    marginRight: 12,
  },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.white },
  content: { padding: 24, paddingTop: 12, paddingBottom: 24 },
  copy: {
    fontFamily: "Archivo_400Regular",
    fontSize: 15,
    lineHeight: 22,
    color: colors.white,
  },
  heading: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 0,
    color: colors.white,
  },
  question: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 28,
    lineHeight: 35,
    letterSpacing: 0,
    color: colors.white,
    textAlign: "center",
  },
  welcomeTitle: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.1,
    color: colors.white,
  },
  tag: {
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  tagText: {
    fontFamily: "Archivo_500Medium",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    color: colors.muted,
  },
  accentRule: { width: 88, height: 3, backgroundColor: colors.lime, borderRadius: 2 },
  purplePanel: {
    backgroundColor: colors.panel,
    borderColor: colors.line,
    borderRadius: 16,
  },
  panel: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 16,
  },
  option: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: "transparent",
  },
  locationSummary: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  purpleOption: {
    backgroundColor: "#FFFFFF08",
    borderColor: "#FFFFFF10",
    borderRadius: 16,
  },
  purpleOptionSelected: {
    backgroundColor: "#B6FF3B14",
    borderColor: colors.lime,
  },
  editorialOption: {
    minHeight: 62,
    borderRadius: 24,
    gap: 12,
    backgroundColor: "#172018E8",
    borderColor: "#D8E7CC0A",
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  levelIcon: {
    height: 37,
    width: 37,
    borderRadius: 12,
    backgroundColor: "#FFFFFF08",
    alignItems: "center",
    justifyContent: "center",
  },
  editorialRadio: { height: 23, width: 23, borderRadius: 12, borderColor: "#51634C33" },
  numberedOption: { minHeight: 55, paddingHorizontal: 10, gap: 10 },
  optionSelected: {
    borderColor: colors.lime,
    backgroundColor: colors.selected,
  },
  goalOption: { minHeight: 54, borderRadius: 30, paddingHorizontal: 16, gap: 11 },
  goalIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#FFFFFF1A",
    alignItems: "center",
    justifyContent: "center",
  },
  goalRadio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF1A",
    borderColor: "transparent",
  },
  radio: {
    width: 16,
    height: 16,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "#87947F",
    alignItems: "center",
    justifyContent: "center",
  },
  number: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 12,
    color: colors.background,
  },
  note: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
  },
  noteIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.selected,
    alignItems: "center",
    justifyContent: "center",
  },
  footnote: { fontSize: 12, lineHeight: 18, marginTop: 16 },
  input: {
    fontFamily: "Archivo_400Regular",
    fontSize: 16,
    lineHeight: 24,
    color: colors.white,
    backgroundColor: colors.panel,
    padding: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: 60,
  },
  pitch: {
    height: 430,
    marginHorizontal: 2,
    marginVertical: 12,
    backgroundColor: "#151E16",
    borderRadius: 14,
  },
  position: {
    position: "absolute",
    width: 48,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: "#2C352A",
    borderWidth: 1,
    borderColor: "#4E5A46",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ translateX: -24 }, { translateY: -22 }],
  },
  positionSelected: { backgroundColor: colors.lime, borderColor: colors.lime },
  positionText: { fontFamily: "Archivo_600SemiBold", fontSize: 12, color: colors.white },
  positionConfirmPanel: {
    borderRadius: 26,
    padding: 20,
    gap: 16,
    backgroundColor: "#284333C9",
    borderWidth: 1,
    borderColor: "#D7F2CF33",
    boxShadow: "0 10px 28px rgba(0,0,0,0.18)",
  },
  positionHero: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 84,
    lineHeight: 92,
    color: colors.lime,
    letterSpacing: -2,
  },
  playstyleHeading: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: 0,
    color: colors.white,
    textAlign: "center",
  },
  playstyleName: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 18,
    lineHeight: 23,
    color: colors.white,
  },
  playstylePosition: {
    position: "absolute",
    top: 12,
    left: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: "#111810B3",
  },
  playstylePositionText: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    color: colors.white,
  },
  playstyleCheck: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  styleCard: {
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#111810",
  },
  cardTitle: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 21,
    lineHeight: 27,
    color: colors.white,
  },
  skillPill: {
    borderRadius: 12,
    backgroundColor: colors.selected,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  segment: {
    flexDirection: "row",
    alignSelf: "center",
    padding: 4,
    borderRadius: 8,
    backgroundColor: "#111912",
  },
  segmentItem: {
    minWidth: 98,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
  },
  smallLabel: {
    fontFamily: "Archivo_500Medium",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    color: colors.muted,
  },
  bigNumber: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 38,
    lineHeight: 44,
    color: colors.white,
  },
  wheelRow: {
    height: 52,
    width: "100%",
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  comparisonColumns: {
    flexDirection: "row",
    gap: 24,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  comparisonColumn: { flex: 1, maxWidth: 140, minWidth: 0, alignItems: "center" },
  comparisonStage: { width: "100%", minHeight: 228, justifyContent: "flex-end" },
  comparisonBar: {
    width: "100%",
    borderRadius: 18,
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 18,
    alignItems: "center",
  },
  comparisonItem: { flexDirection: "row", gap: 5, alignSelf: "stretch" },
  comparisonItemText: { flex: 1, fontSize: 12, lineHeight: 18, color: colors.background },
  comparisonAnswer: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 18,
    lineHeight: 24,
    textAlign: "center",
    flexShrink: 1,
  },
  comparisonLabel: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 12,
    minHeight: 36,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    minHeight: 48,
    paddingVertical: 10,
  },
  day: {
    flex: 1,
    minWidth: 44,
    minHeight: 49,
    borderRadius: 16,
    backgroundColor: "#FFFFFF0A",
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: { fontFamily: "Archivo_600SemiBold", fontSize: 15, color: colors.white },
  scheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF08",
    borderWidth: 1,
    borderColor: "#FFFFFF0D",
    borderRadius: 16,
  },
  scheduleBlock: {
    minHeight: 42,
    paddingVertical: 8,
    flex: 1,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  fuelRow: {
    flexDirection: "row",
    gap: 16,
    paddingVertical: 16,
    alignItems: "flex-start",
  },
  consentNotice: {
    color: colors.muted,
    fontFamily: "Archivo_400Regular",
    fontSize: 14,
    lineHeight: 21,
  },
  footer: { paddingHorizontal: 24, paddingTop: 12, gap: 0 },
  primary: {
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: colors.lime,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  primaryDisabled: { backgroundColor: "#293426" },
  purplePrimary: { backgroundColor: "#FFFFFF20", minHeight: 48 },
  purplePrimaryDisabled: { backgroundColor: "#FFFFFF0D" },
  primaryText: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
    color: colors.background,
    textAlign: "center",
  },
  skip: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 2 },
});
