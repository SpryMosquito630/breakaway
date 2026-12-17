import { presentCoachDrillQuestion } from "../coachAi/authoredQuestions";
import { presentDrill } from "../i18n/presentDrill";
import { spaceLabel } from "../i18n/domainLabels";
import { useLocale } from "../i18n/LocaleProvider";
import { coachPresentation } from "../i18n/coachPresentation";
import { coachOnlinePresentation } from "../i18n/coachOnlinePresentation";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import {
  AppState as NativeAppState,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  ArrowUp,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Settings2,
  RotateCcw,
  Plus,
  Check,
  Play,
  LogIn,
} from "lucide-react-native";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useTheme } from "../theme/ThemeProvider";
import { useApp } from "../state/AppState";
import { COACH_DEV_ENABLED, COACH_REMOTE_ENABLED } from "../config/coach";
import { getPlayerAiSession, usePlayerAiAccount } from "../coachAi/playerAccount";
import { aiAccountCopy } from "../i18n/aiAccount";
import { socialAgeAllowed } from "../social/networkConfig";
import { connectedClient } from "../connected/client";
import {
  discoverCoachService,
  requestService,
  readServiceUsage,
  restoreCoachPair,
  pairCoachService,
  forgetCoachPair,
  ServiceError,
  coachPairRevision,
  type ServiceState,
} from "../coachAi/service";
import {
  hostedCoachIdentityScope,
  resetHostedCoachIdentity,
} from "../coachAi/hostedCoachIdentity";
import { randomUUID } from "expo-crypto";
import { coachReconnectAvailable } from "../coachAi/hostedCoachFailure";
import { hostedCoachAccess, hostedCoachBody } from "../coachAi/hostedCoachEligibility";
import { HOSTED_COACH_REQUESTED } from "../config/hostedCoach";
import {
  stableHostedCoachRequest,
  type HostedCoachRequest,
} from "../coachAi/hostedCoachRequest";
import { remoteCoachAllowed, validateCoachReply } from "../coachAi/recommendations";
import { remoteCoachContextWithCoverage } from "../coachAi/remoteCoachContext";
import { haptic } from "../utils/haptics";
import { Button } from "../components/ui";
import {
  assertOpenAiCoachPermission,
  openAiCoachBasicAllowed,
  openAiCoachConsentScope,
  openAiCoachSavedTrainingIncluded,
  type OpenAiCoachPermission,
} from "../coachAi/openAiCoachConsent";
import { COACH_PERMISSION_POLICY, permissionFor } from "../coachAi/permission";
import {
  coachAccountAgeAllowed,
  guardianCoachAllowed,
  guardianLocalPermissionAllowed,
  pendingGuardianDeclaration,
  pendingAdultDeclaration,
  type GuardianCoachConsent,
} from "../coachAi/guardianConsent";
import {
  requireGuardianConsentClient,
  saveDeclaredGuardianConsent,
} from "../coachAi/guardianConsentClient";
import { guardianCoachCopy } from "../i18n/guardianCoach";
import { CoachSendFlow } from "../coachAi/sendFlow";
import { queueChatTurn, updateChatTurn, type ChatTurn } from "../coachAi/conversation";
import { readAIUsage, type AIUsage } from "../coachAi/usage";
import { CoachTyping } from "../components/CoachTyping";
import { DrillArtwork } from "../components/DrillArtwork";
import { CoachHeader } from "../components/CoachHeader";
import {
  coachConnectionStatus,
  coachTransportFailed,
} from "../coachAi/connectionStatus";
import { FoxMascot } from "../components/FoxMascot";
import { ScalePressable } from "../components/usePressScale";
import { CoachPermissionPopup } from "../components/CoachPermissionPopup";
import {
  ConcentricSendBackground,
  hasNativeConcentricCorners,
} from "../components/ConcentricBackground";
import { coachPermissionStore, useCoachPermission } from "../coachAi/permissionStore";
import { permissionMatches, cancelForPermissionChange } from "../coachAi/permission";
import { coachPermissionCopy } from "../i18n/coachPermission";
import { buildCoachRequest, ChatGeneration } from "../coachAi/memory";
import {
  addCoachDrillToPlan,
  undoCoachPlanAction,
  type CoachPlanUndo,
} from "../coachAi/planAction";
import { trainingPlanToday } from "../domain/training";
import {
  coachConsentKey as consentKey,
  coachRequestFailure,
} from "../coachAi/serviceResponse";

type CoachService = ServiceState & { coachIdentity?: string };
const pairingStorageNotice =
  "Connection works for this app session, but could not be saved. Unlock your device and reconnect before restarting.";

export function Coach({ navigation }: { navigation: any }) {
  const [sendPressed, setSendPressed] = useState(false);
  const hostedRequests = useRef(new Map<number, HostedCoachRequest>());
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const playerAccount = usePlayerAiAccount();
  const accountText = aiAccountCopy(locale);
  const currentPlayerAccount = useRef(playerAccount);
  currentPlayerAccount.current = playerAccount;
  const lastPlayerAccount = useRef({
    id: playerAccount.userId,
    revision: playerAccount.revision,
  });
  const onlineText = coachOnlinePresentation(locale);
  const guardianText = guardianCoachCopy(locale);
  const guardianConsent = useRef<GuardianCoachConsent | null>(null);
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const drillFollowup = (ids: string[]) => {
    const drill = ids.map((id) => catalog.find((row) => row.id === id)).find(Boolean);
    return drill ? presentCoachDrillQuestion(drill, locale) : null;
  };
  const focused = useIsFocused();
  const { data, update, catalog } = useApp();
  const permission = useCoachPermission();
  const permissionText = (key: Parameters<typeof coachPermissionCopy>[0]) =>
    coachPermissionCopy(key, locale);
  const [permissionPopup, setPermissionPopup] = useState(false);
  const permissionQuestionEpoch = useRef(0);
  const explicitOnline = useRef(false);
  const previousPermission = useRef(false);
  const previousPermissionRevision = useRef(permission.revision);
  const hostedAccess = hostedCoachAccess(data.profile.ageBand);
  const ageBlocked =
    !coachAccountAgeAllowed(data.profile.ageBand) ||
    (HOSTED_COACH_REQUESTED && !hostedAccess.allowed);
  const currentAgeBand = useRef(data.profile.ageBand);
  currentAgeBand.current = data.profile.ageBand;
  const [planUndo, setPlanUndo] = useState<{ id: string; value: CoachPlanUndo } | null>(
    null,
  );
  const [planNotice, setPlanNotice] = useState<{ id: string; text: string } | null>(null);
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [mode, setMode] = useState<"auto" | "ai">("auto");
  const [service, setService] = useState<CoachService | null>(null);
  const [coachReachable, setCoachReachable] = useState<boolean | null>(null);
  const [connection, setConnection] = useState("");
  const [usage, setUsage] = useState<{ key: string; value: AIUsage } | null>(null);
  const usageRequest = useRef<AbortController | null>(null);
  const usageSequence = useRef(0);
  const paidRequestActive = useRef(false);
  const [reconnectAvailable, setReconnectAvailable] = useState(false);
  const [signInRequired, setSignInRequired] = useState(false);
  const signInOpening = useRef(false);
  const sendEntry = useRef(false);
  const accountConversation = useRef(false);
  const [busy, setBusy] = useState(false);
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [checking, setChecking] = useState(false);
  const [disclosure, setDisclosure] = useState(false);
  const savedConsent = useRef<string | null>(null);
  const [pairing, setPairing] = useState(false);
  const [pairCode, setPairCode] = useState("");
  const request = useRef<AbortController | null>(null);
  const flow = useRef(new CoachSendFlow());
  const generation = useRef(new ChatGeneration());
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const nearBottom = useRef(true);
  const nextId = useRef(0);
  const activeTurn = useRef<number | null>(null);
  const activeQuestion = useRef("");
  const allowed =
    remoteCoachAllowed(data.profile.ageBand, COACH_REMOTE_ENABLED) && !ageBlocked;
  const remoteAllowed = useRef(allowed);
  remoteAllowed.current = allowed;
  const mounted = useRef(true);
  useEffect(() => {
    if (focused) signInOpening.current = false;
  }, [focused]);
  function editMessage(text: string) {
    setMessage(text);
  }
  const provider = service?.chatProvider === "gemini" ? "Google Gemini" : "OpenAI";
  const headerStatus = coachConnectionStatus({
    allowed,
    checking: checking || (busy && coachReachable !== true),
    reachable: coachReachable,
    serviceAvailable: Boolean(service?.chatAvailable),
    signInRequired:
      signInRequired || Boolean(service?.accountRequired && !playerAccount.userId),
    pairingRequired: Boolean(service?.chatPairRequired && !service.chatPairToken),
  });
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: () => <CoachHeader status={headerStatus} />,
      headerTitleAlign: "left",
      headerRight: () => (
        <View style={{ flexDirection: "row" }}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={copy("Settings")}
            onPress={() => navigation.navigate("Settings")}
            style={styles.headerAction}
          >
            <Settings2 size={18} color={C.ink} strokeWidth={1.5} />
          </ScalePressable>
        </View>
      ),
    });
  }, [navigation, C, s, locale, headerStatus]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
      usageRequest.current?.abort();
    };
  }, []);
  useEffect(() => {
    const before = lastPlayerAccount.current;
    lastPlayerAccount.current = {
      id: playerAccount.userId,
      revision: playerAccount.revision,
    };
    if (playerAccount.userId) setSignInRequired(false);
    if (
      !(service?.accountRequired || accountConversation.current) ||
      (before.id === playerAccount.userId && before.revision === playerAccount.revision)
    )
      return;
    const pending = busy || checking || awaitingReply;
    generation.current.reset();
    previousPermission.current = false;
    previousPermissionRevision.current = coachPermissionStore.getSnapshot().revision;
    request.current?.abort();
    usageRequest.current?.abort();
    usageSequence.current++;
    setUsage(null);
    flow.current.reset();
    savedConsent.current = null;
    guardianConsent.current = null;
    setBusy(false);
    setChecking(false);
    setAwaitingReply(false);
    setPermissionPopup(false);
    setDisclosure(false);
    setPairing(false);
    paidRequestActive.current = false;
    setService(null);
    setCoachReachable(null);
    setSignInRequired(!playerAccount.userId);
    if (before.id && before.id !== playerAccount.userId) {
      setTurns([]);
      setMessage("");
      activeTurn.current = null;
      activeQuestion.current = "";
      hostedRequests.current.clear();
    } else if (pending) {
      markTurn("failed", accountText.changed);
      setMessage(activeQuestion.current);
    }
  }, [playerAccount.userId, playerAccount.revision]);
  async function refreshUsage(active: CoachService) {
    if (paidRequestActive.current) return;
    usageRequest.current?.abort();
    const controller = new AbortController();
    usageRequest.current = controller;
    const epoch = generation.current.value;
    const usageTicket = ++usageSequence.current;
    try {
      const value = await readServiceUsage(active, controller.signal, {
        userId: active.coachIdentity ?? null,
        ...(active.accountRequired ? { accountRevision: active.accountRevision } : {}),
        ...(active.hostedCoach
          ? { currentHostedAgeBand: () => currentAgeBand.current }
          : {}),
        ...(COACH_DEV_ENABLED && active.chatPairToken
          ? { pairRevision: coachPairRevision() }
          : {}),
      });
      if (
        value &&
        mounted.current &&
        !controller.signal.aborted &&
        generation.current.matches(epoch) &&
        usageTicket === usageSequence.current
      )
        setUsage({ key: consentKey(active), value });
    } catch {
      /* Counts cannot block Coach or invent remaining usage. */
    }
  }
  useEffect(() => {
    setUsage(null);
    if (!focused || !service) return;
    void refreshUsage(service);
    const subscription = NativeAppState.addEventListener("change", (state) => {
      if (state === "active") {
        setUsage(null);
        void refreshUsage(service);
      } else usageRequest.current?.abort();
    });
    return () => {
      usageRequest.current?.abort();
      subscription.remove();
    };
  }, [focused, service?.base, service?.coachIdentity, service?.chatPairToken]);
  useEffect(() => {
    if (!allowed) {
      generation.current.reset();
      setReconnectAvailable(false);
      hostedRequests.current.clear();
      savedConsent.current = null;
      request.current?.abort();
      setBusy(false);
      setAwaitingReply(false);
      setChecking(false);
      setMode("auto");
      setService(null);
      setCoachReachable(null);
      flow.current.reset();
      setDisclosure(false);
      setPermissionPopup(false);
      setPairing(false);
      setPairCode("");
      if (!HOSTED_COACH_REQUESTED) void forgetCoachPair();
    }
  }, [allowed]);
  useEffect(() => {
    if (!HOSTED_COACH_REQUESTED && service?.chatProvider !== "openai") return;
    if (
      data.profile.ageBand === "13to17" &&
      (permission.action === "clear" || permission.action === "declined")
    )
      guardianConsent.current = null;
    const active = coachPermissionStore.allowed(
      data.profile.ageBand,
      service?.accountRequired ? service.coachIdentity : undefined,
    );
    if (
      cancelForPermissionChange(
        previousPermission.current,
        active,
        previousPermissionRevision.current !== permission.revision,
        permission.action,
        busy || awaitingReply,
      )
    ) {
      const draft = activeQuestion.current || message;
      newChat();
      setPermissionPopup(false);
      setMessage(draft);
      setMode("auto");
    } else if (
      !explicitOnline.current &&
      permissionMatches(
        permission.record,
        data.profile.ageBand,
        service?.accountRequired ? service.coachIdentity : undefined,
      ) &&
      permission.record?.decision === "declined"
    )
      setMode("auto");
    previousPermission.current = active;
    previousPermissionRevision.current = permission.revision;
  }, [
    permission.record,
    permission.error,
    permission.revision,
    permission.action,
    data.profile.ageBand,
    service?.chatProvider,
    service?.coachIdentity,
    service?.accountRevision,
  ]);
  function newChat() {
    usageRequest.current?.abort();
    paidRequestActive.current = false;
    setReconnectAvailable(false);
    setPlanUndo(null);
    setPlanNotice(null);
    savedConsent.current = null;
    setPermissionPopup(false);
    generation.current.reset();
    request.current?.abort();
    request.current = null;
    flow.current.reset();
    activeTurn.current = null;
    activeQuestion.current = "";
    nearBottom.current = true;
    setTurns([]);
    hostedRequests.current.clear();
    setMessage("");
    setPairCode("");
    setPairing(false);
    setDisclosure(false);
    setConnection("");
    setChecking(false);
    setBusy(false);
    setAwaitingReply(false);
    setMode("auto");
    haptic("selection");
  }
  function markTurn(status: ChatTurn["status"], note?: string) {
    const id = activeTurn.current;
    setTurns((previous) => updateChatTurn(previous, id, { status, note }));
  }
  async function reconnectCoach() {
    if (
      !service?.hostedCoach ||
      !reconnectAvailable ||
      busy ||
      checking ||
      disclosure ||
      pairing
    )
      return;
    const question = message;
    newChat();
    const epoch = generation.current.value;
    setService(null);
    setCoachReachable(null);
    setMessage(question);
    setMode("auto");
    setChecking(true);
    try {
      await resetHostedCoachIdentity();
      if (mounted.current && generation.current.matches(epoch))
        setConnection("Coach connection cleared. Send your question to reconnect.");
    } catch {
      if (mounted.current && generation.current.matches(epoch))
        setConnection(
          "Could not clear your Coach connection. Unlock your device and try again.",
        );
    } finally {
      if (mounted.current && generation.current.matches(epoch)) setChecking(false);
    }
  }
  function failTurn(note: string) {
    markTurn("failed", note);
    setMessage(activeQuestion.current);
  }
  function cancelQuestion(note = onlineText.permissionNeeded) {
    flow.current.cancel();
    setMode("auto");
    setDisclosure(false);
    setPairing(false);
    setPairCode("");
    setConnection("");
    if (activeTurn.current !== null) failTurn(note);
  }
  function basicPermission(active: CoachService) {
    return (
      openAiCoachBasicAllowed(
        active.chatProvider,
        coachPermissionStore.getSnapshot(),
        currentAgeBand.current,
        active.accountRequired ? active.coachIdentity : undefined,
      ) ||
      Boolean(
        active.chatProvider === "openai" &&
        active.accountRequired &&
        active.guardianConsentSupported === true &&
        guardianLocalPermissionAllowed(
          coachPermissionStore.getSnapshot(),
          active.coachIdentity,
        ) &&
        guardianCoachAllowed(
          guardianConsent.current,
          active.coachIdentity,
          currentAgeBand.current,
        ),
      )
    );
  }
  function requestConsentScope(active: CoachService) {
    const base = openAiCoachConsentScope(
      active,
      coachPermissionStore.getSnapshot().revision,
      currentAgeBand.current,
    );
    return currentAgeBand.current === "13to17"
      ? `${base}|guardian:${guardianConsent.current?.grantId ?? "none"}`
      : base;
  }
  async function guardianDecision(
    choice: "allowed" | "declined",
    includeSavedTraining: boolean,
  ) {
    if (
      !service?.accountRequired ||
      !service.coachIdentity ||
      currentAgeBand.current !== "13to17"
    )
      throw new ServiceError(guardianText.accountOnly, "guardian_required");
    const accountId = service.coachIdentity;
    const epoch = generation.current.value;
    const revision = playerAccount.revision;
    const current = () =>
      mounted.current &&
      generation.current.matches(epoch) &&
      currentAgeBand.current === "13to17" &&
      currentPlayerAccount.current.userId === accountId &&
      currentPlayerAccount.current.revision === revision;
    const client = requireGuardianConsentClient();
    if (choice === "allowed") {
      await client.registerAge("13to17", accountId);
      guardianConsent.current = await saveDeclaredGuardianConsent({
        accountId,
        includeSavedTraining,
        current,
      });
    } else {
      guardianConsent.current = null;
      const saved = await coachPermissionStore.save(
        permissionFor("13to17", "declined", accountId, false)!,
      );
      await client.revokeCurrent(accountId);
      if (!current() || !saved)
        throw new ServiceError(guardianText.unavailable, "guardian_unavailable");
    }
  }
  function savedTrainingIncluded(active: CoachService) {
    const scope = requestConsentScope(active);
    if (active.chatProvider !== "openai") return savedConsent.current === scope;
    const authorized = basicPermission(active);
    const teen = currentAgeBand.current === "13to17";
    const scopeAllowed =
      !teen ||
      (guardianConsent.current?.savedTrainingAllowed === true &&
        coachPermissionStore.getSnapshot().record?.savedTrainingAllowed === true);
    return (
      scopeAllowed &&
      openAiCoachSavedTrainingIncluded(
        authorized,
        teen
          ? scopeAllowed
          : (coachPermissionStore.getSnapshot().record?.savedTrainingAllowed ?? true),
      )
    );
  }
  async function continueQuestion(active: CoachService) {
    const epoch = generation.current.value;
    if (!mounted.current || !remoteAllowed.current || !flow.current.question) return;
    if (!coachAccountAgeAllowed(currentAgeBand.current)) {
      cancelQuestion(onlineText.ageRestricted);
      return;
    }
    if (
      currentAgeBand.current === "13to17" &&
      (!active.accountRequired ||
        !active.guardianConsentSupported ||
        active.chatProvider !== "openai")
    ) {
      cancelQuestion(guardianText.accountOnly);
      return;
    }
    const next = flow.current.next({
      enabled: COACH_REMOTE_ENABLED,
      connected: active.chatAvailable,
      pairRequired: !active.accountRequired && active.chatPairRequired,
      paired: Boolean(active.chatPairToken),
      consentKey: requestConsentScope(active),
    });
    if (next === "pair") {
      markTurn("queued", "Pair phone to send");
      setPairCode("");
      setPairing(true);
    } else if (next === "consent") {
      if (active.chatProvider === "openai") {
        await coachPermissionStore.load();
        if (
          !generation.current.matches(epoch) ||
          !mounted.current ||
          !remoteAllowed.current ||
          !flow.current.question
        )
          return;
        const current = coachPermissionStore.getSnapshot();
        if (basicPermission(active)) {
          flow.current.approve(requestConsentScope(active));
          const question = flow.current.take(requestConsentScope(active));
          if (question) await sendAI(question, active);
        } else if (
          !explicitOnline.current &&
          permissionMatches(
            current.record,
            currentAgeBand.current,
            active.accountRequired ? active.coachIdentity : undefined,
          ) &&
          current.record?.decision === "declined"
        )
          cancelQuestion();
        else {
          permissionQuestionEpoch.current = generation.current.value;
          setPermissionPopup(true);
        }
        return;
      }
      markTurn("queued", "Waiting for your approval");
      setDisclosure(true);
    } else if (next === "send") {
      const question = flow.current.take(requestConsentScope(active));
      if (question) await sendAI(question, active);
    }
  }
  async function checkConnection() {
    if (!allowed || checking || busy || !flow.current.question) return;
    const epoch = generation.current.value;
    const controller = new AbortController();
    request.current = controller;
    setChecking(true);
    setConnection("");
    setPairing(false);
    setDisclosure(false);
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const discovered = await discoverCoachService(
        controller.signal,
        currentAgeBand.current,
      );
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        !coachAccountAgeAllowed(currentAgeBand.current) ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      setService(discovered);
      setCoachReachable(discovered?.chatAvailable ? true : null);
      if (discovered?.accountRequired) accountConversation.current = true;
      if (!discovered?.chatAvailable) {
        flow.current.cancel();
        failTurn(onlineText.unavailable);
        return;
      }
      const session = discovered.hostedCoach
        ? undefined
        : discovered.accountRequired
          ? await getPlayerAiSession()
          : connectedClient
            ? { ...(await connectedClient.auth.getSession()), accountRevision: undefined }
            : undefined;
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        !coachAccountAgeAllowed(currentAgeBand.current) ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      if (
        !discovered.hostedCoach &&
        (!session?.data.session || session.error) &&
        !(COACH_DEV_ENABLED && !discovered.accountRequired && discovered.chatDevAllowed)
      ) {
        flow.current.cancel();
        setSignInRequired(true);
        failTurn(accountText.required);
        return;
      }
      let active: CoachService = {
        ...discovered,
        ...(discovered.accountRequired && session
          ? {
              accountRevision: session.accountRevision,
              accountUserId: session.data.session?.user.id,
            }
          : {}),
        coachIdentity: discovered.hostedCoach
          ? hostedCoachIdentityScope()
          : session?.error
            ? undefined
            : session?.data.session?.user.id,
      };
      if (COACH_DEV_ENABLED && discovered.chatDevAllowed && discovered.chatPairRequired)
        active = {
          ...(await restoreCoachPair(active)),
          coachIdentity: active.coachIdentity,
        };
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        !coachAccountAgeAllowed(currentAgeBand.current) ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      if (
        currentAgeBand.current === "13to17" &&
        (!active.accountRequired ||
          !active.guardianConsentSupported ||
          active.chatProvider !== "openai")
      ) {
        flow.current.cancel();
        failTurn(guardianText.accountOnly);
        return;
      }
      if (active.accountRequired) {
        const age = currentAgeBand.current;
        if (!coachAccountAgeAllowed(age)) return;
        const client = requireGuardianConsentClient();
        let status = await client.registerAge(age!, active.coachIdentity!);
        await coachPermissionStore.load();
        const local = coachPermissionStore.getSnapshot();
        const currentAccount = () =>
          currentPlayerAccount.current.userId === active.coachIdentity &&
          currentPlayerAccount.current.revision === active.accountRevision;
        if (!currentAccount())
          throw new ServiceError(accountText.changed, "account_changed");
        if (age === "adult" && pendingAdultDeclaration(local.record)) {
          if (
            controller.signal.aborted ||
            !generation.current.matches(epoch) ||
            currentAgeBand.current !== age
          )
            return;
          const saved = await coachPermissionStore.save(
            permissionFor(
              "adult",
              "allowed",
              active.coachIdentity,
              local.record!.savedTrainingAllowed,
            )!,
          );
          if (!saved || !currentAccount())
            throw new ServiceError(accountText.changed, "account_changed");
        }
        if (age === "13to17" && pendingGuardianDeclaration(local.record, status)) {
          const accountId = active.coachIdentity!;
          const record = local.record!;
          status = await saveDeclaredGuardianConsent({
            accountId,
            includeSavedTraining: record.savedTrainingAllowed === true,
            current: () =>
              mounted.current &&
              generation.current.matches(epoch) &&
              !controller.signal.aborted &&
              currentAccount() &&
              currentAgeBand.current === age,
          });
        }
        if (
          !mounted.current ||
          !generation.current.matches(epoch) ||
          controller.signal.aborted ||
          currentAgeBand.current !== age
        )
          return;
        if (status.accountId !== active.coachIdentity || status.ageBand !== age)
          throw new ServiceError(guardianText.unavailable, "guardian_unavailable");
        guardianConsent.current = status;
      }
      setService(active);
      setSignInRequired(false);
      if (active.chatPairPersisted === false) setConnection(pairingStorageNotice);
      clearTimeout(timer);
      await continueQuestion(active);
    } catch (error) {
      if (!generation.current.matches(epoch)) return;
      flow.current.cancel();
      if (mounted.current && remoteAllowed.current && generation.current.matches(epoch)) {
        setCoachReachable(coachTransportFailed(error) ? false : null);
        const needsAccount =
          error instanceof ServiceError && error.code === "auth_required";
        setSignInRequired(needsAccount);
        let note = onlineText.connectionFailed;
        if (error instanceof ServiceError) {
          switch (error.code) {
            case "auth_required":
              note = accountText.required;
              break;
            case "auth_unavailable":
              note = accountText.unavailable;
              break;
            case "account_changed":
              note = accountText.changed;
              break;
            case "guardian_unavailable":
              note = onlineText.permissionUnavailable;
              break;
            case "guardian_required":
              note = guardianText.parentNeeded;
              break;
            case "permission_required":
              note = onlineText.permissionNeeded;
              break;
          }
        }
        failTurn(note);
      }
    } finally {
      clearTimeout(timer);
      if (mounted.current && generation.current.matches(epoch)) setChecking(false);
    }
  }
  async function pairDevice() {
    if (
      !allowed ||
      !COACH_DEV_ENABLED ||
      !service?.chatDevAllowed ||
      !service.chatPairRequired ||
      checking ||
      busy ||
      !/^\d{8}$/.test(pairCode)
    )
      return;
    const epoch = generation.current.value;
    const controller = new AbortController();
    request.current = controller;
    setChecking(true);
    setConnection("");
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const paired = await pairCoachService(service, pairCode, controller.signal);
      if (!generation.current.matches(epoch)) return;
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        !coachAccountAgeAllowed(currentAgeBand.current) ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      ) {
        await forgetCoachPair(paired.chatPairStoreRevision);
        return;
      }
      setService(paired);
      setPairCode("");
      setPairing(false);
      if (paired.chatPairPersisted === false) setConnection(pairingStorageNotice);
      clearTimeout(timer);
      if (flow.current.question) await continueQuestion(paired);
      else setConnection("Phone paired. Send your question.");
      haptic("success");
    } catch (e) {
      if (mounted.current && remoteAllowed.current && generation.current.matches(epoch)) {
        if (e instanceof ServiceError && e.code === "pair_changed") {
          flow.current.reset();
          setPairing(false);
          setService(null);
          setCoachReachable(null);
          failTurn(e.message);
        }
        setPairCode("");
        setConnection(
          e instanceof Error && e.name !== "AbortError"
            ? e.message
            : "Pairing timed out. Your question is still here. Try again.",
        );
      }
    } finally {
      clearTimeout(timer);
      if (mounted.current && generation.current.matches(epoch)) setChecking(false);
    }
  }
  function openPlayerSignIn() {
    if (
      !mounted.current ||
      !socialAgeAllowed(currentAgeBand.current) ||
      signInOpening.current
    )
      return;
    signInOpening.current = true;
    navigation.navigate("SocialAccount");
  }
  async function send(question = message, retryId?: number) {
    const text = question.trim();
    if (busy || checking || disclosure || pairing || permissionPopup) return;
    // A known account gate is an entry action, not a failed conversation turn.
    if (
      allowed &&
      (signInRequired ||
        (service?.accountRequired && !currentPlayerAccount.current.userId))
    ) {
      openPlayerSignIn();
      return;
    }
    if (!text || sendEntry.current) return;
    // On cold entry health metadata may be the first evidence that this service
    // requires an account. Resolve that before consuming the draft or adding a turn.
    if (
      allowed &&
      !HOSTED_COACH_REQUESTED &&
      !currentPlayerAccount.current.userId &&
      !service
    ) {
      sendEntry.current = true;
      const epoch = generation.current.value;
      const account = currentPlayerAccount.current;
      const age = currentAgeBand.current;
      const controller = new AbortController();
      request.current = controller;
      setChecking(true);
      setConnection("");
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const discovered = await discoverCoachService(controller.signal, age);
        if (
          !mounted.current ||
          !remoteAllowed.current ||
          controller.signal.aborted ||
          !generation.current.matches(epoch) ||
          currentAgeBand.current !== age ||
          currentPlayerAccount.current.userId !== account.userId ||
          currentPlayerAccount.current.revision !== account.revision
        )
          return;
        setCoachReachable(discovered?.chatAvailable ? true : null);
        if (discovered?.accountRequired) {
          accountConversation.current = true;
          setService(discovered);
          setSignInRequired(true);
          openPlayerSignIn();
          return;
        }
      } catch (error) {
        if (mounted.current && generation.current.matches(epoch)) {
          setCoachReachable(coachTransportFailed(error) ? false : null);
          setConnection(onlineText.connectionFailed);
        }
        return;
      } finally {
        clearTimeout(timer);
        sendEntry.current = false;
        if (mounted.current && generation.current.matches(epoch)) setChecking(false);
      }
    }
    setReconnectAvailable(false);
    haptic("light");
    setConnection("");
    const id = retryId ?? ++nextId.current;
    activeTurn.current = id;
    activeQuestion.current = text;
    nearBottom.current = true;
    setTurns((previous) => queueChatTurn(previous, id, text));
    setMessage("");
    if (!allowed || !coachAccountAgeAllowed(currentAgeBand.current)) {
      failTurn(
        !COACH_REMOTE_ENABLED
          ? onlineText.notConfigured
          : currentAgeBand.current === undefined
            ? onlineText.ageRequired
            : onlineText.ageRestricted,
      );
      return;
    }
    explicitOnline.current = true;
    flow.current.queue(text);
    await checkConnection();
  }
  async function sendAI(text: string, active: CoachService) {
    if (
      !allowed ||
      !active.chatAvailable ||
      !coachAccountAgeAllowed(currentAgeBand.current)
    )
      return;
    if (
      currentAgeBand.current === "13to17" &&
      (!active.accountRequired ||
        !active.guardianConsentSupported ||
        !basicPermission(active))
    )
      return;
    const epoch = generation.current.value;
    const permissionRevision = coachPermissionStore.getSnapshot().revision;
    const consentAge = currentAgeBand.current;
    const consentGrantId =
      consentAge === "13to17" ? guardianConsent.current?.grantId : undefined;
    const consentScope = requestConsentScope(active);
    const includeSaved = savedTrainingIncluded(active);
    const memoryScope = `${consentScope}|saved:${includeSaved}`;
    const openAiPermission: OpenAiCoachPermission | undefined =
      active.chatProvider === "openai"
        ? {
            expectedRevision: permissionRevision,
            allowed: () =>
              currentAgeBand.current === consentAge &&
              basicPermission(active) &&
              (consentAge !== "13to17" ||
                guardianConsent.current?.grantId === consentGrantId),
            revision: () => coachPermissionStore.getSnapshot().revision,
          }
        : undefined;
    const pairRevision =
      COACH_DEV_ENABLED && (active.chatPairRequired || active.chatPairToken)
        ? coachPairRevision()
        : undefined;
    const controller = new AbortController();
    request.current = controller;
    paidRequestActive.current = true;
    usageSequence.current++;
    usageRequest.current?.abort();
    setUsage(null);
    setMode("ai");
    setBusy(true);
    markTurn("sending", "Sending…");
    const timer = setTimeout(() => controller.abort(), 70000);
    try {
      if (active.chatProvider === "openai") assertOpenAiCoachPermission(openAiPermission);
      const session = active.hostedCoach
        ? undefined
        : active.accountRequired
          ? await getPlayerAiSession()
          : connectedClient
            ? { ...(await connectedClient.auth.getSession()), accountRevision: undefined }
            : undefined;
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        !coachAccountAgeAllowed(currentAgeBand.current) ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      if (
        !active.hostedCoach &&
        (!session?.data.session || session.error) &&
        !(COACH_DEV_ENABLED && !active.accountRequired && active.chatDevAllowed)
      )
        throw Error(onlineText.sessionUnavailable);
      const identity = active.hostedCoach
        ? hostedCoachIdentityScope()
        : session?.error
          ? undefined
          : session?.data.session?.user.id;
      if (
        identity !== active.coachIdentity ||
        (active.accountRequired && session?.accountRevision !== active.accountRevision)
      ) {
        flow.current.reset();
        throw Error(
          "Your account changed. Send again to review sharing before using AI.",
        );
      }
      if (active.chatProvider === "openai") assertOpenAiCoachPermission(openAiPermission);
      const sharing = remoteCoachContextWithCoverage(data, catalog, includeSaved);
      const context = sharing.context;
      const payload = buildCoachRequest({
        turns,
        scope: memoryScope,
        provider: active.chatProvider,
        currentId: activeTurn.current,
        message: text,
        context,
        memoryAvailable: active.chatMemoryAvailable === true,
        ...(active.hostedCoach ? { eligibility: { ageBand: "adult" as const } } : {}),
      });
      if (sharing.sharedDrillCount < sharing.eligibleDrillCount)
        setConnection(
          [
            active.chatPairPersisted === false ? pairingStorageNotice : "",
            `Sharing ${sharing.sharedDrillCount} of ${sharing.eligibleDrillCount} compatible drills. Full instructions stay on this device.`,
          ]
            .filter(Boolean)
            .join(" "),
        );
      setAwaitingReply(true);
      let body = active.hostedCoach
        ? hostedCoachBody(payload, currentAgeBand.current)
        : JSON.stringify({
            ...payload,
            eligibility: { ageBand: currentAgeBand.current },
            consentPolicyVersion: COACH_PERMISSION_POLICY,
            includeSavedTraining: includeSaved,
            ...(consentAge === "13to17" ? { consentGrantId } : {}),
          });
      let hostedRequestId: string | undefined;
      if (activeTurn.current !== null) {
        const old = hostedRequests.current.get(activeTurn.current);
        const stable = stableHostedCoachRequest(old, memoryScope, body, randomUUID);
        hostedRequests.current.set(activeTurn.current, stable);
        while (hostedRequests.current.size > 20)
          hostedRequests.current.delete(hostedRequests.current.keys().next().value!);
        body = stable.body;
        hostedRequestId = stable.id;
      }
      const value = await requestService<unknown>(
        active,
        "chat",
        body,
        controller.signal,
        true,
        {
          userId: active.coachIdentity ?? null,
          pairRevision,
          ...(active.accountRequired ? { accountRevision: active.accountRevision } : {}),
          ...(openAiPermission ? { openAiPermission } : {}),
          ...(active.hostedCoach
            ? { currentHostedAgeBand: () => currentAgeBand.current }
            : {}),
          ...(active.hostedCoach
            ? {
                currentHostedPermission: () =>
                  active.chatProvider === "openai" &&
                  coachPermissionStore.allowed(currentAgeBand.current),
              }
            : {}),
          ...(active.hostedCoach
            ? {
                currentHostedPermissionRevision: () =>
                  coachPermissionStore.getSnapshot().revision,
              }
            : {}),
        },
        hostedRequestId,
      );
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        !coachAccountAgeAllowed(currentAgeBand.current) ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      if (active.chatProvider === "openai") assertOpenAiCoachPermission(openAiPermission);
      const reportedUsage = readAIUsage(value);
      if (reportedUsage) {
        usageSequence.current++;
        setUsage({ key: consentKey(active), value: reportedUsage });
      }
      const reply = validateCoachReply(
        value,
        context.allowedDrillIds,
        active.chatProvider,
      );
      setCoachReachable(true);
      const id = activeTurn.current;
      setTurns((previous) =>
        updateChatTurn(previous, id, {
          status: "complete",
          note: undefined,
          answer: reply,
          memoryScope: active.chatMemoryAvailable ? memoryScope : undefined,
        }),
      );
      setMessage("");
      setReconnectAvailable(false);
    } catch (e) {
      if (!generation.current.matches(epoch)) return;
      if (mounted.current)
        setCoachReachable(coachTransportFailed(e) ? false : null);
      e = coachRequestFailure(e, pairRevision, coachPairRevision());
      if (mounted.current && e instanceof ServiceError && e.usage) {
        usageSequence.current++;
        setUsage({ key: consentKey(active), value: e.usage });
      }
      if (mounted.current && remoteAllowed.current)
        setReconnectAvailable(Boolean(active.hostedCoach) && coachReconnectAvailable(e));
      flow.current.cancel();
      if (
        e instanceof ServiceError &&
        (e.code === "account_changed" || e.code === "pair_changed")
      ) {
        flow.current.reset();
        if (mounted.current && generation.current.matches(epoch)) {
          setService(null);
          setCoachReachable(null);
          setDisclosure(false);
          setPairing(false);
        }
      }
      if (
        e instanceof ServiceError &&
        e.code === "auth_required" &&
        active.accountRequired
      ) {
        setSignInRequired(true);
        setUsage(null);
        setPairing(false);
        setDisclosure(false);
      }
      if (
        e instanceof ServiceError &&
        e.code === "pair_required" &&
        !active.accountRequired
      ) {
        const cleared = await forgetCoachPair(pairRevision);
        if (
          !mounted.current ||
          !remoteAllowed.current ||
          !generation.current.matches(epoch)
        )
          return;
        const recovery = coachRequestFailure(
          e,
          pairRevision === undefined ? undefined : pairRevision + 1,
          coachPairRevision(),
        );
        if (recovery !== e) {
          flow.current.reset();
          if (mounted.current && generation.current.matches(epoch)) {
            setService(null);
            setCoachReachable(null);
            setPairing(false);
            failTurn((recovery as ServiceError).message);
          }
          return;
        }
        if (!cleared && mounted.current && generation.current.matches(epoch))
          setConnection(
            "Could not clear the connection from device storage. It is blocked for this app session; unlock your device and reconnect before restarting.",
          );
        if (
          mounted.current &&
          remoteAllowed.current &&
          generation.current.matches(epoch)
        ) {
          // The server rejected this before a provider call. Resume only this
          // explicit question after the owner repairs the development pairing.
          flow.current.queue(text);
          setMode("auto");
          setDisclosure(false);
          setPairing(true);
          setPairCode("");
          setService({
            ...active,
            chatPairRequired: true,
            chatPairToken: undefined,
            chatPairExpiresAt: undefined,
          });
        }
      }
      if (mounted.current && remoteAllowed.current && generation.current.matches(epoch)) {
        if (
          e instanceof ServiceError &&
          e.code === "pair_required" &&
          !active.accountRequired
        )
          markTurn("queued", "Pair phone to retry");
        else
          failTurn(
            e instanceof Error && e.name !== "AbortError"
              ? e.message
              : onlineText.timedOut,
          );
      }
    } finally {
      clearTimeout(timer);
      if (request.current === controller) paidRequestActive.current = false;
      if (mounted.current && generation.current.matches(epoch)) {
        setBusy(false);
        setAwaitingReply(false);
      }
    }
  }
  function addToPlan(id: string) {
    let result: ReturnType<typeof addCoachDrillToPlan> | undefined;
    update((current) => {
      result = addCoachDrillToPlan(current, catalog, id);
      return result.data;
    });
    if (!result) {
      setPlanNotice({
        id,
        text: "Your plan is unavailable. Try again after data recovery.",
      });
    } else if (result.status === "blocked") {
      setPlanNotice({ id, text: result.reason });
    } else if (result.status === "added") {
      setPlanUndo({ id, value: result.undo });
      setPlanNotice(null);
      haptic("success");
    } else {
      setPlanNotice(null);
      haptic("selection");
    }
  }
  function undoPlan(id: string) {
    if (!planUndo || planUndo.id !== id) return;
    let restored = false;
    update((current) => {
      const next = undoCoachPlanAction(current, planUndo.value);
      restored = next !== null;
      return next ?? current;
    });
    setPlanUndo(null);
    setPlanNotice(
      restored ? null : { id, text: "Your plan changed. Review it in My plan." },
    );
    haptic(restored ? "selection" : "warning");
  }
  function drillCards(ids: string[]) {
    const planned = new Set(trainingPlanToday(data, catalog));
    return [...new Set(ids)].map((id) => {
      const drill = catalog.find((d) => d.id === id);
      if (!drill) return null;
      const presented = presentDrill(drill, locale);
      return (
        <View key={id} style={styles.drillSuggestion}>
          <View
            style={[
              styles.drill,
              { backgroundColor: C.white, borderColor: C.lineStrong },
            ]}
          >
            <Text style={[s.sectionLabel, { color: C.green }]}>
              {copy("Suggested drill")}
            </Text>
            <View style={styles.drillSummary}>
              <DrillArtwork drill={drill} showPlayBadge={false} />
              <View style={styles.grow}>
                <Text accessibilityRole="header" style={s.h3}>
                  {presented.name}
                </Text>
                <Text style={s.small}>
                  {statusCopy(drill.skill)} · {spaceLabel(drill.space, locale)}
                </Text>
              </View>
            </View>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={format("Start drill: {0}", presented.name)}
              onPress={() => {
                haptic("selection");
                // Detail is the shared video/timer preparation screen. It keeps
                // setup checks and active-session protection before countdown.
                navigation.navigate("Detail", { id });
              }}
              style={({ pressed }) => [
                styles.drillStart,
                {
                  backgroundColor: C.lime,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Play
                size={16}
                color={C.onLime}
                strokeWidth={1.5}
                aria-hidden={true}
              />
              <Text style={[s.h3, { color: C.onLime }]}>
                {copy("Start drill")}
              </Text>
            </ScalePressable>
            {planned.has(id) ? (
              <View
                accessible
                accessibilityLabel={format(
                  "{0} is in your plan",
                  presentDrill(drill, locale).name,
                )}
                style={[styles.planAction, styles.planStatus]}
              >
                <Check
                  size={18}
                  color={C.green}
                  strokeWidth={1.5}
                  aria-hidden={true}
                />
                <Text style={[s.small, { color: C.muted }]}>
                  {copy("In plan")}
                </Text>
              </View>
            ) : (
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={format(
                  "Add {0} to my plan",
                  presentDrill(drill, locale).name,
                )}
                onPress={() => addToPlan(id)}
                style={({ pressed }) => [
                  styles.planAction,
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Plus
                  size={18}
                  color={C.green}
                  strokeWidth={1.5}
                  aria-hidden={true}
                />
                <Text style={[s.small, { color: C.green }]}>
                  {copy("Add to plan")}
                </Text>
              </ScalePressable>
            )}
          </View>
          {planUndo?.id === id ? (
            <View style={styles.planFeedback}>
              <Text accessibilityLiveRegion="polite" style={s.small}>
                {copy("Added to your plan")}
              </Text>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={format(
                  "Undo adding {0}",
                  presentDrill(drill, locale).name,
                )}
                onPress={() => undoPlan(id)}
                style={styles.retry}
              >
                <Text style={[s.small, { color: C.green }]}>{copy("Undo")}</Text>
              </ScalePressable>
            </View>
          ) : null}
          {planNotice?.id === id ? (
            <Text accessibilityLiveRegion="polite" style={s.small}>
              {statusCopy(planNotice.text)}
            </Text>
          ) : null}
        </View>
      );
    });
  }
  const paused = busy || checking || disclosure || pairing || permissionPopup;
  const signInEntry =
    allowed &&
    (signInRequired || Boolean(service?.accountRequired && !playerAccount.userId));
  const sendDisabled = paused || (!signInEntry && !message.trim());
  useEffect(() => {
    if (!focused || paused || !message.trim()) setSendPressed(false);
  }, [focused, paused, message]);
  const suggestions = [
    { label: "Improve my first touch", icon: "football" },
    { label: "Help with today’s training", icon: "clipboard" },
    { label: "Prepare for match day", icon: "calendar" },
  ] as const;
  return (
    <KeyboardAvoidingView
      style={[styles.page, { backgroundColor: C.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
    >
      <CoachPermissionPopup
        visible={permissionPopup}
        ageBand={data.profile.ageBand}
        accountId={service?.accountRequired ? service.coachIdentity : undefined}
        onlineReady={Boolean(service?.chatAvailable)}
        onGuardianDecision={
          data.profile.ageBand === "13to17" && service?.accountRequired
            ? guardianDecision
            : undefined
        }
        onDone={(result) => {
          setPermissionPopup(false);
          if (
            !mounted.current ||
            !generation.current.matches(permissionQuestionEpoch.current)
          )
            return;
          if (
            result === "allowed" &&
            service?.chatProvider === "openai" &&
            basicPermission(service)
          ) {
            void continueQuestion(service);
          } else {
            explicitOnline.current = false;
            cancelQuestion();
            if (result === "failed") setConnection(onlineText.permissionSaveFailed);
          }
        }}
      />
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        scrollEventThrottle={100}
        onScroll={({ nativeEvent }) => {
          nearBottom.current =
            nativeEvent.contentSize.height -
              nativeEvent.layoutMeasurement.height -
              nativeEvent.contentOffset.y <
            90;
        }}
        onContentSizeChange={() => {
          if (turns.length && nearBottom.current)
            scroll.current?.scrollToEnd({ animated: false });
        }}
      >
        {ageBlocked ? (
          <Text style={s.body} accessibilityLiveRegion="polite">
            {hostedAccess.reason === "age_unknown"
              ? onlineText.ageRequired
              : data.profile.ageBand === "13to17"
                ? guardianText.accountOnly
                : onlineText.ageRestricted}
          </Text>
        ) : !COACH_REMOTE_ENABLED ? (
          <Text style={s.body} accessibilityLiveRegion="polite">
            {onlineText.notConfigured}
          </Text>
        ) : null}
        {!turns.length ? (
          <View style={styles.welcome}>
            <View
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.welcomeMascot}
            >
              <FoxMascot size={140} />
            </View>
            <Text accessibilityRole="header" style={[s.h1, styles.welcomeTitle]}>
              {coachPresentation("What are we working on today?", locale)}
            </Text>
            <View style={styles.suggestions}>
              {suggestions.map(({ label, icon }) => (
                <ScalePressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityLabel={coachPresentation(label, locale)}
                  accessibilityHint={coachPresentation(
                    "Adds this question to the message field",
                    locale,
                  )}
                  accessibilityState={{ disabled: paused }}
                  disabled={paused}
                  onPress={() => {
                    if (paused) return;
                    editMessage(coachPresentation(label, locale));
                    haptic("selection");
                  }}
                  style={({ pressed }) => [
                    styles.suggestion,
                    {
                      backgroundColor: C.white,
                      borderColor: C.line,
                      opacity: paused ? 0.5 : pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  {icon === "football" ? (
                    <Ionicons name="football-outline" size={23} color={C.ink} />
                  ) : icon === "clipboard" ? (
                    <ClipboardList size={23} color={C.ink} strokeWidth={1.5} />
                  ) : (
                    <CalendarDays size={23} color={C.ink} strokeWidth={1.5} />
                  )}
                  <Text style={[s.h3, styles.suggestionLabel]}>
                    {coachPresentation(label, locale)}
                  </Text>
                  <ChevronRight size={18} color={C.muted} strokeWidth={1.5} />
                </ScalePressable>
              ))}
            </View>
          </View>
        ) : null}
        {turns.map((turn) => (
          <View key={turn.id} style={styles.turn}>
            <View style={styles.userColumn}>
              <View style={[styles.question, { backgroundColor: C.lime }]}>
                <Text selectable style={[s.body, styles.chatText, { color: C.onLime }]}>
                  {turn.question}
                </Text>
              </View>
              {turn.status !== "complete" ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[
                    s.small,
                    styles.status,
                    { color: turn.status === "failed" ? C.danger : C.muted },
                  ]}
                >
                  {turn.status === "failed"
                    ? copy("Couldn’t send")
                    : statusCopy(turn.note ?? "")}
                </Text>
              ) : null}
              {turn.status === "failed" ? (
                <View style={styles.failure}>
                  <Text style={[s.small, { textAlign: "right" }]}>
                    {statusCopy(turn.note ?? "")}
                  </Text>
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel={format("Retry question: {0}", turn.question)}
                    accessibilityState={{ disabled: paused }}
                    disabled={paused}
                    onPress={() => void send(turn.question, turn.id)}
                    style={styles.retry}
                  >
                    <RotateCcw size={18} color={C.green} strokeWidth={1.5} />
                    <Text style={[s.small, { color: C.green }]}>{copy("Retry")}</Text>
                  </ScalePressable>
                </View>
              ) : null}
            </View>
            {turn.answer ? (
              <View style={styles.assistantRow}>
                <View style={styles.answerColumn}>
                  <View
                    style={[
                      styles.assistantBubble,
                      { backgroundColor: C.white, borderColor: C.line },
                    ]}
                  >
                    <Text selectable style={[s.body, styles.chatText, { color: C.ink }]}>
                      {turn.answer.reply}
                    </Text>
                  </View>
                  {drillCards(turn.answer.drillIds)}
                  {turn.id === turns[turns.length - 1]?.id &&
                  drillFollowup(turn.answer.drillIds) ? (
                    <ScalePressable
                      accessibilityRole="button"
                      disabled={paused}
                      onPress={() => {
                        editMessage(drillFollowup(turn.answer!.drillIds)!);
                        haptic("selection");
                      }}
                      style={styles.followup}
                    >
                      <Text style={[s.small, { color: C.green }]}>
                        {drillFollowup(turn.answer.drillIds)}
                      </Text>
                    </ScalePressable>
                  ) : null}
                  <Text style={[s.small, styles.source]}>
                    {format(
                      "AI · {0}",
                      turn.answer.source === "gemini" ? "Google Gemini" : "OpenAI",
                    )}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ))}
        {awaitingReply && focused ? (
          <View style={styles.assistantRow}>
            <View
              style={[
                styles.assistantBubble,
                styles.pendingAnswer,
                { backgroundColor: C.white, borderColor: C.line },
              ]}
            >
              <CoachTyping color={C.muted} />
            </View>
          </View>
        ) : null}
        {service?.hostedCoach && reconnectAvailable && !paused ? (
          <View style={styles.suggestions}>
            <Text style={s.small}>
              {copy(
                "Reconnect clears this chat and its Coach connection. Your training stays saved.",
              )}
            </Text>
            <Button
              label={copy("Reconnect Coach")}
              kind="secondary"
              onPress={() => void reconnectCoach()}
            />
          </View>
        ) : null}
        {pairing && allowed && COACH_DEV_ENABLED ? (
          <View style={[styles.consent, { backgroundColor: C.soft }]}>
            <Text style={s.h3}>{copy("Pair this development test")}</Text>
            <Text style={s.small}>
              {copy(
                "This private preview needs the one-time code provided with your Expo link. Released apps will not use this test code.",
              )}
            </Text>
            <TextInput
              accessibilityLabel={copy("Coach pairing code")}
              value={pairCode}
              onChangeText={(value) => setPairCode(value.replace(/\D/g, "").slice(0, 8))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={8}
              autoCorrect={false}
              autoCapitalize="none"
              placeholder={copy("8-digit code")}
              placeholderTextColor={C.muted}
              editable={!checking && !busy}
              style={[
                s.body,
                styles.pairInput,
                { color: C.ink, borderColor: C.lineStrong, backgroundColor: C.bg },
              ]}
            />
            <Button
              label={checking ? copy("Pairing…") : copy("Pair phone")}
              onPress={() => void pairDevice()}
              disabled={checking || busy || pairCode.length !== 8}
              kind="lime"
            />
            <Button
              label={onlineText.cancel}
              onPress={() => cancelQuestion(onlineText.cancelled)}
              kind="secondary"
              disabled={checking || busy}
            />
          </View>
        ) : null}
        {connection ? (
          <Text accessibilityLiveRegion="polite" style={s.small}>
            {statusCopy(connection)}
          </Text>
        ) : null}
        {disclosure && allowed ? (
          <View style={[styles.consent, { backgroundColor: C.soft }]}>
            <Text style={s.h3}>{copy("Before you use AI")}</Text>
            {service?.chatProvider === "openai" ? (
              <View style={{ gap: 4 }}>
                <Text accessibilityRole="header" style={s.h3}>
                  {permissionText("Sent to OpenAI")}
                </Text>
                <Text style={s.body}>
                  {permissionText(
                    "Questions, recent replies, position and training focus.",
                  )}
                </Text>
                <Text style={s.small}>{permissionText("Avoid private details.")}</Text>
              </View>
            ) : (
              <Text style={s.body}>
                {provider} {copy("receives your")}{" "}
                {service?.chatMemoryAvailable
                  ? copy("messages, recent replies")
                  : "question"}
                {copy(
                  "and training preferences, your saved plan and recent training progress to generate a reply. Videos and body measurements stay on this device.",
                )}
              </Text>
            )}
            {service?.chatProvider === "openai" ? (
              <View style={{ gap: 4 }}>
                <Text accessibilityRole="header" style={s.h3}>
                  {permissionText("Saved training")}
                </Text>
                <Text style={s.body}>
                  {permissionText(
                    "Includes your saved plan and recent training progress automatically when authorized.",
                  )}
                </Text>
                <Text style={s.small}>
                  {permissionText(
                    "You can review or clear Coach permission in Settings.",
                  )}
                </Text>
                <Text style={s.small}>
                  {permissionText(
                    "Saved context excludes names, body measurements, private notes and videos.",
                  )}
                </Text>
              </View>
            ) : null}
            {service?.hostedCoach ? (
              <>
                <Text style={s.small}>
                  {copy(
                    "Your device connects automatically. Breakaway processes this chat in the cloud. Replies expire after 24 hours; scheduled deletion may take longer.",
                  )}
                </Text>
                <Text style={s.small}>
                  {format(
                    "Up to {0} online questions per day on this device. Failed requests can count; built-in training stays available.",
                    service.chatUserDailyLimit ?? 5,
                  )}
                </Text>
              </>
            ) : null}
            <Button
              label={
                service?.chatProvider === "openai"
                  ? permissionText("Use OpenAI for Coach")
                  : copy("Send question")
              }
              kind="lime"
              onPress={() => {
                if (
                  !service ||
                  !flow.current.question ||
                  !coachAccountAgeAllowed(currentAgeBand.current)
                )
                  return;
                const scope = requestConsentScope(service);
                if (service.chatProvider !== "openai") savedConsent.current = scope;
                flow.current.approve(scope);
                setDisclosure(false);
                const question = flow.current.take(scope);
                if (question) void sendAI(question, service);
              }}
            />
            <Button
              label={onlineText.cancel}
              kind="secondary"
              onPress={() => cancelQuestion(onlineText.cancelled)}
            />
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.composerArea, { backgroundColor: C.bg }]}>
        {signInEntry ? (
          socialAgeAllowed(data.profile.ageBand) ? (
            <Button
              label={accountText.signIn}
              kind="secondary"
              onPress={openPlayerSignIn}
            />
          ) : (
            <Text style={s.small}>{accountText.restricted}</Text>
          )
        ) : null}
        <View
          style={[
            styles.composer,
            { backgroundColor: C.white, borderColor: C.lineStrong },
          ]}
        >
          <ConcentricSendBackground
            fill={C.lime}
            opacity={sendDisabled ? 0.45 : sendPressed ? 0.8 : 1}
          />
          <TextInput
            accessibilityLabel={copy("Message to coach")}
            value={message}
            onChangeText={editMessage}
            maxLength={1500}
            multiline
            numberOfLines={1}
            placeholder={copy("Message Coach…")}
            placeholderTextColor={C.muted}
            editable={!paused}
            style={[s.body, styles.input, { color: C.ink }]}
          />
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={signInEntry ? accountText.signIn : copy("Send question")}
            accessibilityState={{ disabled: sendDisabled }}
            disabled={sendDisabled}
            onPressIn={() => setSendPressed(true)}
            onPressOut={() => setSendPressed(false)}
            onPress={() => void send()}
            style={({ pressed }) => [
              styles.send,
              {
                backgroundColor: hasNativeConcentricCorners ? "transparent" : C.lime,
                opacity: sendDisabled ? 0.45 : pressed ? 0.8 : 1,
              },
            ]}
          >
            {signInEntry ? (
              <LogIn size={18} color={C.onLime} strokeWidth={1.5} />
            ) : (
              <ArrowUp size={18} color={C.onLime} strokeWidth={1.5} />
            )}
          </ScalePressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1 },
  welcome: { gap: 24 },
  welcomeMascot: { alignSelf: "center", maxWidth: "100%" },
  welcomeTitle: { maxWidth: 340 },
  suggestions: { gap: 8 },
  suggestion: {
    minHeight: 56,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  suggestionLabel: { flex: 1 },
  followup: { minHeight: 48, paddingVertical: 12, justifyContent: "center" },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    gap: 24,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  headerAction: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  assistantRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  answerColumn: { flex: 1, maxWidth: 520, gap: 8 },
  assistantBubble: {
    flexShrink: 1,
    maxWidth: 520,
    padding: 16,
    borderRadius: 16,
    borderTopLeftRadius: 4,
    borderWidth: 1,
  },
  pendingAnswer: { flex: 1 },
  chatText: { fontSize: 16, lineHeight: 24 },
  grow: { flex: 1, gap: 4 },
  drillSuggestion: { gap: 8 },
  drillSummary: { flexDirection: "row", alignItems: "center", gap: 12 },
  drill: {
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    borderRadius: 16,
    borderWidth: 1,
  },
  drillStart: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  planAction: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  planStatus: { minHeight: 36, paddingBottom: 8 },
  planFeedback: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  turn: { gap: 16 },
  userColumn: { alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "88%", gap: 4 },
  question: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderBottomRightRadius: 4,
  },
  status: { fontSize: 13, lineHeight: 20, paddingRight: 4 },
  source: { fontSize: 13, lineHeight: 20 },
  failure: { alignItems: "flex-end", maxWidth: 290 },
  retry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 8,
  },
  consent: { padding: 16, gap: 12, borderRadius: 16 },
  pairInput: { minHeight: 52, padding: 12, borderWidth: 1, borderRadius: 12 },
  composerArea: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 4,
    paddingLeft: 12,
    borderWidth: 1,
    borderRadius: 16,
  },
  input: { flex: 1, minHeight: 48, maxHeight: 120, paddingVertical: 12, paddingRight: 4 },
  send: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
