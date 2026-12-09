import {
  presentCoachQuestion,
  presentCoachDrillQuestion,
} from "../coachAi/authoredQuestions";
import { presentDrill } from "../i18n/presentDrill";
import { useLocale } from "../i18n/LocaleProvider";
import { coachPresentation } from "../i18n/coachPresentation";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  ArrowUp,
  ChevronRight,
  Settings2,
  RotateCcw,
  SquarePen,
  Plus,
  Check,
} from "lucide-react-native";
import { useIsFocused } from "@react-navigation/native";
import { useTheme } from "../theme/ThemeProvider";
import { useApp } from "../state/AppState";
import { COACH_DEV_ENABLED, COACH_REMOTE_ENABLED } from "../config/coach";
import { connectedClient } from "../connected/client";
import {
  discoverCoachService,
  requestService,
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
import { HOSTED_COACH_REQUESTED, HOSTED_COACH_CONFIG } from "../config/hostedCoach";
import {
  stableHostedCoachRequest,
  type HostedCoachRequest,
} from "../coachAi/hostedCoachRequest";
import {
  coachContextWithCoverage,
  offlineCoach,
  remoteCoachAllowed,
  validateCoachReply,
} from "../coachAi/recommendations";
import { haptic } from "../utils/haptics";
import { Button } from "../components/ui";
import { CoachSendFlow } from "../coachAi/sendFlow";
import { queueChatTurn, updateChatTurn, type ChatTurn } from "../coachAi/conversation";
import { CoachTyping } from "../components/CoachTyping";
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
import { coachQuestionSuggestions } from "../coachAi/savedContext";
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
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const suggestedQuestion = (question: string) =>
    presentCoachQuestion(question, data, locale);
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
  const hostedAgeBlocked = HOSTED_COACH_REQUESTED && !hostedAccess.allowed;
  const currentAgeBand = useRef(data.profile.ageBand);
  currentAgeBand.current = data.profile.ageBand;
  const [planUndo, setPlanUndo] = useState<{ id: string; value: CoachPlanUndo } | null>(
    null,
  );
  const [planNotice, setPlanNotice] = useState<{ id: string; text: string } | null>(null);
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [mode, setMode] = useState<"auto" | "offline" | "ai">(
    COACH_REMOTE_ENABLED && !hostedAgeBlocked ? "auto" : "offline",
  );
  const [service, setService] = useState<CoachService | null>(null);
  const [connection, setConnection] = useState("");
  const [reconnectAvailable, setReconnectAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [checking, setChecking] = useState(false);
  const [disclosure, setDisclosure] = useState(false);
  const [shareSaved, setShareSaved] = useState(false);
  const savedConsent = useRef<string | null>(null);
  const savedChoiceScope = useRef<string | null>(null);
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
    remoteCoachAllowed(data.profile.ageBand, COACH_REMOTE_ENABLED) && !hostedAgeBlocked;
  const remoteAllowed = useRef(allowed);
  remoteAllowed.current = allowed;
  const mounted = useRef(true);
  const provider = service?.chatProvider === "gemini" ? "Google Gemini" : "OpenAI";
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <Text numberOfLines={1} style={s.h1}>
          {coachPresentation("Coach", locale)}
        </Text>
      ),
      headerRight: () => (
        <View style={{ flexDirection: "row" }}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={copy("New chat")}
            accessibilityHint={copy("Clear this conversation and start fresh")}
            onPress={newChat}
            style={styles.headerAction}
          >
            <SquarePen size={18} color={C.ink} strokeWidth={1.5} />
          </ScalePressable>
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
  }, [navigation, C, s, locale]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!allowed) {
      generation.current.reset();
      setReconnectAvailable(false);
      hostedRequests.current.clear();
      savedConsent.current = null;
      request.current?.abort();
      setBusy(false);
      setChecking(false);
      setAwaitingReply(false);
      setMode("offline");
      setService(null);
      flow.current.reset();
      setDisclosure(false);
      setPermissionPopup(false);
      setPairing(false);
      setPairCode("");
      if (!HOSTED_COACH_REQUESTED) void forgetCoachPair();
    }
  }, [allowed]);
  useEffect(() => {
    if (!HOSTED_COACH_REQUESTED) return;
    const active = coachPermissionStore.allowed(data.profile.ageBand);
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
      setMode("offline");
    } else if (
      !explicitOnline.current &&
      permissionMatches(permission.record, data.profile.ageBand) &&
      permission.record?.decision === "declined"
    )
      setMode("offline");
    previousPermission.current = active;
    previousPermissionRevision.current = permission.revision;
  }, [
    permission.record,
    permission.error,
    permission.revision,
    permission.action,
    data.profile.ageBand,
  ]);
  function newChat() {
    setReconnectAvailable(false);
    setPlanUndo(null);
    setPlanNotice(null);
    setShareSaved(false);
    savedConsent.current = null;
    savedChoiceScope.current = null;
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
    setMode((current) => (current === "offline" ? "offline" : "auto"));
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
  function answerOffline(text: string) {
    const id = activeTurn.current;
    setTurns((previous) =>
      updateChatTurn(previous, id, {
        status: "complete",
        note: undefined,
        answer: offlineCoach(text, data, catalog, locale),
      }),
    );
    setMessage("");
  }
  function chooseOffline() {
    const question = flow.current.question;
    flow.current.cancel();
    setMode("offline");
    setDisclosure(false);
    setPairing(false);
    setPairCode("");
    setConnection("");
    if (question) answerOffline(question);
  }
  async function continueQuestion(active: CoachService) {
    const epoch = generation.current.value;
    if (!mounted.current || !remoteAllowed.current || !flow.current.question) return;
    const next = flow.current.next({
      enabled: COACH_REMOTE_ENABLED,
      connected: active.chatAvailable,
      pairRequired: active.chatPairRequired,
      paired: Boolean(active.chatPairToken),
      consentKey: consentKey(active),
    });
    if (next === "pair") {
      markTurn("queued", "Pair phone to send");
      setPairCode("");
      setPairing(true);
    } else if (next === "consent") {
      if (active.hostedCoach && active.chatProvider === "openai") {
        await coachPermissionStore.load();
        if (
          !generation.current.matches(epoch) ||
          !mounted.current ||
          !remoteAllowed.current ||
          !flow.current.question
        )
          return;
        const current = coachPermissionStore.getSnapshot();
        if (coachPermissionStore.allowed(currentAgeBand.current)) {
          savedConsent.current =
            shareSaved && savedChoiceScope.current === active.coachIdentity
              ? consentKey(active)
              : null;
          flow.current.approve(consentKey(active));
          const question = flow.current.take(consentKey(active));
          if (question) await sendAI(question, active);
        } else if (
          !explicitOnline.current &&
          permissionMatches(current.record, currentAgeBand.current) &&
          current.record?.decision === "declined"
        )
          chooseOffline();
        else {
          permissionQuestionEpoch.current = generation.current.value;
          setPermissionPopup(true);
        }
        return;
      }
      markTurn("queued", "Waiting for your approval");
      setShareSaved(false);
      setDisclosure(true);
    } else if (next === "send") {
      const question = flow.current.take(consentKey(active));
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
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      setService(discovered);
      if (!discovered?.chatAvailable) {
        flow.current.cancel();
        failTurn("AI is unavailable. Retry or use the offline guide.");
        return;
      }
      const session = discovered.hostedCoach
        ? undefined
        : await connectedClient?.auth.getSession();
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      if (
        !discovered.hostedCoach &&
        (!session?.data.session || session.error) &&
        !(COACH_DEV_ENABLED && discovered.chatDevAllowed)
      ) {
        flow.current.cancel();
        failTurn("AI is not available in this build yet. You can use the offline guide.");
        return;
      }
      let active: CoachService = {
        ...discovered,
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
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      setService(active);
      if (active.chatPairPersisted === false) setConnection(pairingStorageNotice);
      clearTimeout(timer);
      await continueQuestion(active);
    } catch {
      if (!generation.current.matches(epoch)) return;
      flow.current.cancel();
      if (mounted.current && remoteAllowed.current && generation.current.matches(epoch))
        failTurn("Could not reach AI. Retry or use the offline guide.");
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
  async function send(question = message, retryId?: number) {
    const text = question.trim();
    if (!text || busy || checking || disclosure || pairing) return;
    setReconnectAvailable(false);
    haptic("light");
    setConnection("");
    const id = retryId ?? ++nextId.current;
    activeTurn.current = id;
    activeQuestion.current = text;
    nearBottom.current = true;
    setTurns((previous) => queueChatTurn(previous, id, text));
    setMessage("");
    if (mode === "offline" || !COACH_REMOTE_ENABLED || hostedAgeBlocked) {
      answerOffline(text);
      return;
    }
    flow.current.queue(text);
    await checkConnection();
  }
  async function sendAI(text: string, active: CoachService) {
    if (!allowed || !active.chatAvailable) return;
    const epoch = generation.current.value;
    const pairRevision =
      COACH_DEV_ENABLED && (active.chatPairRequired || active.chatPairToken)
        ? coachPairRevision()
        : undefined;
    const controller = new AbortController();
    request.current = controller;
    setMode("ai");
    setBusy(true);
    markTurn("sending", "Sending…");
    const timer = setTimeout(() => controller.abort(), 70000);
    try {
      const session = active.hostedCoach
        ? undefined
        : await connectedClient?.auth.getSession();
      if (
        !mounted.current ||
        !remoteAllowed.current ||
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      if (
        !active.hostedCoach &&
        (!session?.data.session || session.error) &&
        !(COACH_DEV_ENABLED && active.chatDevAllowed)
      )
        throw Error(
          "AI is unavailable for this session. Your question is still here; you can use the offline guide.",
        );
      const identity = active.hostedCoach
        ? hostedCoachIdentityScope()
        : session?.error
          ? undefined
          : session?.data.session?.user.id;
      if (identity !== active.coachIdentity) {
        flow.current.reset();
        throw Error(
          "Your account changed. Send again to review sharing before using AI.",
        );
      }
      const sharing = coachContextWithCoverage(
        data,
        catalog,
        savedConsent.current === consentKey(active),
      );
      const context = sharing.context;
      const payload = buildCoachRequest({
        turns,
        scope: consentKey(active),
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
        : JSON.stringify(payload);
      let hostedRequestId: string | undefined;
      if (active.hostedCoach && activeTurn.current !== null) {
        const old = hostedRequests.current.get(activeTurn.current);
        const stable = stableHostedCoachRequest(
          old,
          `${consentKey(active)}|saved:${savedConsent.current === consentKey(active)}`,
          body,
          randomUUID,
        );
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
        controller.signal.aborted ||
        !generation.current.matches(epoch)
      )
        return;
      const reply = validateCoachReply(
        value,
        context.allowedDrillIds,
        active.chatProvider,
      );
      const id = activeTurn.current;
      setTurns((previous) =>
        updateChatTurn(previous, id, {
          status: "complete",
          note: undefined,
          answer: reply,
          memoryScope: active.chatMemoryAvailable ? consentKey(active) : undefined,
        }),
      );
      setMessage("");
      setReconnectAvailable(false);
    } catch (e) {
      if (!generation.current.matches(epoch)) return;
      e = coachRequestFailure(e, pairRevision, coachPairRevision());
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
          setDisclosure(false);
          setPairing(false);
        }
      }
      if (e instanceof ServiceError && e.code === "pair_required") {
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
        if (e instanceof ServiceError && e.code === "pair_required")
          markTurn("queued", "Pair phone to retry");
        else
          failTurn(
            e instanceof Error && e.name !== "AbortError"
              ? e.message
              : "AI took too long. Retry or use the offline guide.",
          );
      }
    } finally {
      clearTimeout(timer);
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
    return ids.map((id) => {
      const drill = catalog.find((d) => d.id === id);
      if (!drill) return null;
      return (
        <View key={id}>
          <View style={[styles.drill, { borderColor: C.lineStrong }]}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={format(
                "Open {0} drill and practice timer",
                presentDrill(drill, locale).name,
              )}
              onPress={() => {
                haptic("selection");
                navigation.navigate("Detail", { id });
              }}
              style={({ pressed }) => [
                styles.drillOpen,
                {
                  backgroundColor: pressed ? C.pitchSoft : "transparent",
                },
              ]}
            >
              <View style={styles.grow}>
                <Text style={s.h3}>{presentDrill(drill, locale).name}</Text>
                <Text style={s.small}>{statusCopy(drill.skill)}</Text>
              </View>
              <ChevronRight size={18} color={C.muted} strokeWidth={1.5} />
            </ScalePressable>
            {planned.has(id) ? (
              <View
                accessible
                accessibilityLabel={format(
                  "{0} is in your plan",
                  presentDrill(drill, locale).name,
                )}
                style={styles.planAction}
              >
                <Check size={18} color={C.green} strokeWidth={1.5} aria-hidden={true} />
                <Text style={[s.small, { color: C.muted }]}>{copy("In plan")}</Text>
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
                <Plus size={18} color={C.green} strokeWidth={1.5} aria-hidden={true} />
                <Text style={[s.small, { color: C.green }]}>{copy("Add")}</Text>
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
  useEffect(() => {
    if (!focused || paused || !message.trim()) setSendPressed(false);
  }, [focused, paused, message]);
  const authoredSuggestions = coachQuestionSuggestions(data, catalog);
  const suggestions = [
    suggestedQuestion(authoredSuggestions[0]),
    drillFollowup(trainingPlanToday(data, catalog)) ??
      suggestedQuestion(authoredSuggestions[1]),
  ];
  return (
    <KeyboardAvoidingView
      style={[styles.page, { backgroundColor: C.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
    >
      <CoachPermissionPopup
        visible={permissionPopup}
        ageBand={data.profile.ageBand}
        onlineReady={Boolean(service?.chatAvailable)}
        onDone={(result) => {
          setPermissionPopup(false);
          if (
            !mounted.current ||
            !generation.current.matches(permissionQuestionEpoch.current)
          )
            return;
          if (
            result === "allowed" &&
            service?.hostedCoach &&
            service.chatProvider === "openai" &&
            coachPermissionStore.allowed(currentAgeBand.current)
          ) {
            savedConsent.current =
              shareSaved && savedChoiceScope.current === service.coachIdentity
                ? consentKey(service)
                : null;
            flow.current.approve(consentKey(service));
            const question = flow.current.take(consentKey(service));
            if (question) void sendAI(question, service);
          } else {
            explicitOnline.current = false;
            chooseOffline();
            if (result === "failed")
              setConnection(
                permissionText(
                  "Permission could not be saved. Built-in guidance is still available.",
                ),
              );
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
        <Text style={s.small}>
          {mode === "offline"
            ? copy("Offline guide · no AI")
            : mode === "ai"
              ? format("AI assistant · {0}", provider)
              : copy("AI training assistant")}
        </Text>
        {hostedAgeBlocked ? (
          <Text style={s.body} accessibilityLiveRegion="polite">
            {hostedAccess.reason === "age_unknown"
              ? copy(
                  "Choose your actual age range in Settings before using public AI Coach. Built-in plans and guidance are still available.",
                )
              : copy(
                  "Public AI Coach is not available for players under 18 in this version. Built-in plans and guidance are still available.",
                )}
          </Text>
        ) : null}
        {!turns.length ? (
          <View style={styles.welcome}>
            <Text style={[s.body, styles.chatText, { color: C.ink }]}>
              {coachPresentation(
                COACH_REMOTE_ENABLED
                  ? "What will you practice today?"
                  : "AI not connected. Use the built-in guide.",
                locale,
              )}
            </Text>
            <View style={styles.suggestions}>
              {suggestions.map((question) => (
                <ScalePressable
                  key={question}
                  accessibilityRole="button"
                  accessibilityLabel={question}
                  accessibilityHint={coachPresentation(
                    "Adds this question to the message field",
                    locale,
                  )}
                  onPress={() => {
                    setMessage(question);
                    haptic("selection");
                  }}
                  style={({ pressed }) => [
                    styles.suggestion,
                    { borderColor: C.lineStrong, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Text style={[s.body, { color: C.ink, flex: 1 }]}>{question}</Text>
                  <ChevronRight size={18} color={C.muted} strokeWidth={1.5} />
                </ScalePressable>
              ))}
            </View>
          </View>
        ) : null}
        {turns.map((turn) => (
          <View key={turn.id} style={styles.turn}>
            <View style={styles.userColumn}>
              <View style={[styles.question, { backgroundColor: C.pitchSoft }]}>
                <Text selectable style={[s.body, styles.chatText, { color: C.ink }]}>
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
                  <View style={styles.assistantBubble}>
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
                        setMessage(drillFollowup(turn.answer!.drillIds)!);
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
                    {turn.answer.source === "offline"
                      ? copy("Offline guide · fixed rules")
                      : format(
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
            <View style={[styles.assistantBubble, styles.pendingAnswer]}>
              <CoachTyping color={C.muted} />
            </View>
          </View>
        ) : null}
        {allowed && mode === "offline" && !paused ? (
          <ScalePressable
            accessibilityRole="button"
            onPress={() => {
              explicitOnline.current = true;
              setMode("auto");
            }}
            style={styles.modeSwitch}
          >
            <Text style={s.small}>{copy("Use AI coach")}</Text>
          </ScalePressable>
        ) : null}
        {HOSTED_COACH_REQUESTED && HOSTED_COACH_CONFIG && allowed ? (
          <View style={styles.sharingRow}>
            <View style={styles.grow}>
              <Text style={s.body}>
                {permissionText("Include saved training for this chat")}
              </Text>
              <Text style={s.small}>
                {copy(
                  "Current plan, last 8 sessions and 12 self-reported tests for this chat.",
                )}
              </Text>
            </View>
            <Switch
              accessibilityLabel={permissionText("Include saved training for this chat")}
              value={shareSaved}
              onValueChange={(value) => {
                setShareSaved(value);
                savedChoiceScope.current = value ? hostedCoachIdentityScope() : null;
                savedConsent.current = value && service ? consentKey(service) : null;
              }}
              trackColor={{ true: C.green }}
            />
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
              label={copy("Keep offline guide")}
              onPress={chooseOffline}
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
            <Text style={s.body}>
              {provider} {copy("receives your")}{" "}
              {service?.chatMemoryAvailable
                ? copy("messages, recent replies")
                : "question"}
              {copy(
                "and training preferences to generate a reply. Videos and body measurements stay on this device.",
              )}
            </Text>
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
            <View style={styles.sharingRow}>
              <View style={styles.grow}>
                <Text style={s.body}>{copy("Include saved training")}</Text>
                <Text style={s.small}>
                  {copy(
                    "Current plan, last 8 sessions and 12 self-reported tests for this chat.",
                  )}
                </Text>
              </View>
              <Switch
                accessibilityLabel={copy("Include saved training in this chat")}
                value={shareSaved}
                onValueChange={setShareSaved}
                trackColor={{ true: C.green }}
              />
            </View>
            <Button
              label={copy("Send question")}
              kind="lime"
              onPress={() => {
                if (!service || !flow.current.question) return;
                savedConsent.current = shareSaved ? consentKey(service) : null;
                flow.current.approve(consentKey(service));
                setDisclosure(false);
                const question = flow.current.take(consentKey(service));
                if (question) void sendAI(question, service);
              }}
            />
            <Button
              label={copy("Keep offline guide")}
              kind="secondary"
              onPress={chooseOffline}
            />
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.composerArea, { backgroundColor: C.bg }]}>
        <View
          style={[
            styles.composer,
            { backgroundColor: C.white, borderColor: C.lineStrong },
          ]}
        >
          <ConcentricSendBackground
            fill={C.lime}
            opacity={!message.trim() || paused ? 0.45 : sendPressed ? 0.8 : 1}
          />
          <TextInput
            accessibilityLabel={
              mode === "offline"
                ? copy("Question for offline training guide")
                : copy("Message to coach")
            }
            value={message}
            onChangeText={setMessage}
            maxLength={1500}
            multiline
            numberOfLines={1}
            placeholder={
              mode === "offline" ? copy("Ask the offline guide…") : copy("Message Coach…")
            }
            placeholderTextColor={C.muted}
            editable={!paused}
            style={[s.body, styles.input, { color: C.ink }]}
          />
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={
              mode === "offline" ? copy("Ask offline guide") : copy("Send question")
            }
            accessibilityState={{ disabled: !message.trim() || paused }}
            disabled={!message.trim() || paused}
            onPressIn={() => setSendPressed(true)}
            onPressOut={() => setSendPressed(false)}
            onPress={() => void send()}
            style={({ pressed }) => [
              styles.send,
              {
                backgroundColor: hasNativeConcentricCorners ? "transparent" : C.lime,
                opacity: !message.trim() || paused ? 0.45 : pressed ? 0.8 : 1,
              },
            ]}
          >
            <ArrowUp size={18} color={C.onLime} strokeWidth={1.5} />
          </ScalePressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1 },
  welcome: { gap: 16 },
  suggestions: { gap: 8 },
  suggestion: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 0,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  followup: { minHeight: 48, paddingVertical: 12, justifyContent: "center" },
  sharingRow: { flexDirection: "row", alignItems: "center", gap: 12 },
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
  },
  // Reserve a few response lines while an actual request is pending.
  // This is layout space, not a simulated answer or invented work.
  pendingAnswer: { minHeight: 96, flex: 1 },
  chatText: { fontSize: 16, lineHeight: 24 },
  grow: { flex: 1, gap: 4 },
  drill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    minHeight: 64,
    borderBottomWidth: 1,
  },
  drillOpen: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  planAction: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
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
  modeSwitch: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    paddingHorizontal: 12,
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
