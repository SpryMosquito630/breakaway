import { accountServiceMatches, accountAuthorization } from "./accountServiceContract";
import { ACCOUNT_AI_CONFIG, ACCOUNT_AI_REQUESTED } from "../config/accountAi";
import { guardianServiceSupported } from "./guardianConsent";
import { getPlayerAiSession } from "./playerAccount";
import { readHostedServiceUsage } from "./usageTransport";
import { assertHostedCoachAge } from "./hostedCoachEligibility";
import { readAIUsage, validPaidRequestId, type AIUsage } from "./usage";
import { assertOpenAiCoachPermission } from "./openAiCoachConsent";
import { runAnalysisRequest } from "./analysisRequestLifecycle";
import { recordDiagnostic } from "../diagnostics/state";
import { validShotPose } from "../domain/shotPose";
import { validShotTechnique } from "../domain/shotTechnique";
import { shotReviewProvider, type ShotReviewProvider } from "../domain/shotDisclosure";
import { assertTargetUploadSource, checkedTargetResponse } from "./shotTargetRequest";
import { digest, CryptoDigestAlgorithm, randomUUID } from "expo-crypto";
import {
  targetSelectionAvailable,
  targetSelectionBytes,
  type ShotTargetSelection,
  type TargetResultMetadata,
} from "../domain/shotTarget";
import { Platform } from "react-native";
import {
  HOSTED_ANALYSIS_CONFIG,
  HOSTED_ANALYSIS_REQUESTED,
} from "../config/hostedAnalysis";
import { hostedIdentity } from "./hostedIdentity";
import { HOSTED_COACH_CONFIG, HOSTED_COACH_REQUESTED } from "../config/hostedCoach";
import { hostedCoachIdentity, hostedCoachIdentityScope } from "./hostedCoachIdentity";
import { requestHostedCoach } from "./hostedCoachTransport";
import { discoverHostedCoach } from "./hostedCoachDiscovery";
import type { AgeBand } from "../domain/model";
import { requestHostedAnalysis } from "./hostedTransport";
import Constants from "expo-constants";
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { COACH_DEV_ENABLED } from "../config/coach";
import { makeCoachPair, validCoachPair } from "./pairing";
import {
  readCoachPair,
  saveCoachPairIfUnchanged,
  forgetStoredCoachPair,
  coachPairRevision,
  coachPairPersisted,
} from "./pairStore";
import {
  ServiceError,
  requireGradedShotReview,
  readServiceResponse,
  assertCoachRequestIdentity,
  type CoachRequestIdentity,
} from "./serviceResponse";
export { ServiceError } from "./serviceResponse";
export { coachPairRevision } from "./pairStore";
import { connectedClient } from "../connected/client";
import type { ImagePickerAsset } from "expo-image-picker";
import { prepareShotReviewConnection } from "./shotReviewPreparation";
import { clipLimits, ClipValidationError } from "./clipValidation";
export { ClipValidationError } from "./clipValidation";
export const CLIP_LIMITS = clipLimits(
  Boolean(HOSTED_ANALYSIS_CONFIG || ACCOUNT_AI_CONFIG),
);
export type ServiceState = {
  base: string;
  token: string;
  hosted?: boolean;
  accountHosted?: boolean;
  hostedCoach?: boolean;
  hostedAgeBand?: AgeBand;
  chatUserDailyLimit?: number;
  accountRequired?: boolean;
  guardianConsentSupported?: boolean;
  accountUserId?: string;
  accountRevision?: number;
  aiAvailable: boolean;
  chatAvailable?: boolean;
  chatProvider?: "openai" | "gemini";
  chatDevAllowed?: boolean;
  chatPairRequired?: boolean;
  chatMemoryAvailable?: boolean;
  chatPairToken?: string;
  chatPairExpiresAt?: number;
  chatPairPersisted?: boolean;
  chatPairStoreRevision?: number;
  jointViewAvailable: boolean;
  shotReviewAvailable?: boolean;
  shotReviewProvider?: ShotReviewProvider | null;
  targetSelectionAvailable?: boolean;
  targetSelectionContractVersion?: number;
  bodyRegionFeedbackAvailable?: boolean;
};
export type Feedback = {
  source: "openai";
  summary: string;
  limitations: string;
  observations: {
    timestampSeconds: number;
    observation: string;
    uncertainty: string;
    drillId: string | null;
  }[];
};
export type Joint = { x: number; y: number; visibility: number };
export type JointResult = TargetResultMetadata & {
  durationSeconds: number;
  width: number;
  height: number;
  sampleFps: number;
  fullBodyVisible: boolean;
  visibleFrameFraction: number;
  limitations: string;
  frames: { timestampSeconds: number; joints: (Joint | null)[] }[];
};
function baseURL() {
  if (process.env.EXPO_PUBLIC_ANALYSIS_URL)
    return process.env.EXPO_PUBLIC_ANALYSIS_URL.replace(/\/$/, "");
  if (Platform.OS === "web" && typeof location !== "undefined")
    return `${location.origin}/api/replay`;
  const host = Constants.expoConfig?.hostUri;
  return host
    ? `${/exp\.direct|on\.expo\.app|ngrok/.test(host) ? "https" : "http"}://${host}/api/replay`
    : null;
}
/** A configured cloud Coach never falls back to the laptop or its public bearer. */
export async function discoverCoachService(
  signal?: AbortSignal,
  ageBand?: AgeBand,
): Promise<ServiceState | null> {
  if (ACCOUNT_AI_REQUESTED || !HOSTED_COACH_REQUESTED) return discoverService(signal);
  const config = HOSTED_COACH_CONFIG;
  if (!config) return null;
  return discoverHostedCoach(config.base, ageBand, signal, fetch);
}
export async function discoverService(
  signal?: AbortSignal,
): Promise<ServiceState | null> {
  const account = ACCOUNT_AI_CONFIG;
  if (ACCOUNT_AI_REQUESTED && !account) return null;
  const hosted = account ? null : HOSTED_ANALYSIS_CONFIG;
  if (!account && HOSTED_ANALYSIS_REQUESTED && !hosted) return null;
  const base = account?.base ?? hosted?.base ?? baseURL();
  const token = hosted || account ? "" : process.env.EXPO_PUBLIC_ANALYSIS_TOKEN;
  if (!base || (!hosted && !account && !token)) return null;
  const response = await fetch(`${base}/health`, { signal, redirect: "error" });
  const body = await response.json();
  if (hosted && (body.hosted !== true || body.authentication !== "firebase")) return null;
  if (account && !accountServiceMatches(body)) return null;
  return response.ok && body.available
    ? {
        base,
        token: token ?? "",
        hosted: Boolean(hosted),
        accountHosted: Boolean(account),
        aiAvailable: body.aiAvailable === true,
        chatAvailable: body.chatAvailable === true,
        chatProvider: body.chatProvider === "gemini" ? "gemini" : "openai",
        accountRequired:
          body.chatAuthentication === "account" ||
          body.aiLimits?.scope === "verified_account",
        guardianConsentSupported: guardianServiceSupported(body),
        chatDevAllowed: body.chatDevAllowed === true,
        chatPairRequired: body.chatPairRequired === true,
        chatMemoryAvailable: body.chatMemoryAvailable === true,
        jointViewAvailable: body.jointViewAvailable === true,
        shotReviewAvailable: body.shotReviewAvailable === true,
        shotReviewProvider: shotReviewProvider(body),
        targetSelectionAvailable: body.targetSelectionAvailable === true,
        targetSelectionContractVersion: body.targetSelectionContractVersion,
        bodyRegionFeedbackAvailable: body.bodyRegionFeedbackAvailable === true,
      }
    : null;
}
export async function requestService<T>(
  service: ServiceState,
  path: string,
  body: BodyInit,
  signal: AbortSignal,
  json = false,
  identity?: CoachRequestIdentity,
  hostedRequestId?: string,
  target?: ShotTargetSelection,
): Promise<T> {
  if (path === "shot-review" && !shotReviewProvider(service))
    throw new ServiceError(
      "Technique review is unavailable on this connection. Body tracking can still finish.",
      "service_unavailable",
    );
  return runAnalysisRequest<T>({
    signal,
    enabled: path === "pose" || path === "shot-review",
    record: (event) => void recordDiagnostic(event),
    perform: (onDispatch) =>
      performServiceRequest<T>(
        service,
        path,
        body,
        signal,
        json,
        identity,
        hostedRequestId,
        target,
        onDispatch,
      ),
    accept: (value) => {
      const duration =
        value && typeof value === "object" && "durationSeconds" in value
          ? value.durationSeconds
          : NaN;
      if (
        (path === "pose" && !validShotPose(value)) ||
        (path === "shot-review" &&
          !validShotTechnique(value, typeof duration === "number" ? duration : NaN))
      )
        throw new ServiceError(
          "This analysis result could not be validated. Retry your video.",
          "invalid_analysis_result",
        );
      if (path === "shot-review")
        requireGradedShotReview(value, typeof duration === "number" ? duration : NaN);
      if (
        path === "shot-review" &&
        (!shotReviewProvider(service) ||
          (value as { source?: unknown }).source !== shotReviewProvider(service))
      )
        throw new ServiceError(
          "The feedback provider changed. Review sharing and try again.",
          "provider_changed",
        );
      return value;
    },
  });
}
async function performServiceRequest<T>(
  service: ServiceState,
  path: string,
  body: BodyInit,
  signal: AbortSignal,
  json = false,
  identity?: CoachRequestIdentity,
  hostedRequestId?: string,
  target?: ShotTargetSelection,
  onDispatch: () => void = () => {},
): Promise<T> {
  if (
    ["chat", "shot-review", "coach", "food"].includes(path) &&
    !validPaidRequestId(hostedRequestId)
  )
    throw new ServiceError(
      "Retry this request with its original request ID.",
      "request_id_required",
    );
  const needsOpenAiPermission = path === "chat" && service.chatProvider === "openai";
  if (needsOpenAiPermission) assertOpenAiCoachPermission(identity?.openAiPermission);
  if (service.hostedCoach) {
    if (
      path !== "chat" ||
      typeof body !== "string" ||
      !hostedRequestId ||
      !identity?.userId
    )
      throw new ServiceError(
        "Send your Coach question again to review sharing.",
        "request_id_required",
      );
    return requestHostedCoach<T>({
      base: service.base,
      body,
      signal,
      requestId: hostedRequestId,
      expectedScope: identity.userId,
      currentScope: hostedCoachIdentityScope,
      identity: () => hostedCoachIdentity(identity.userId!, signal),
      currentAgeBand: identity.currentHostedAgeBand ?? (() => undefined),
      currentPermission: identity.currentHostedPermission ?? (() => false),
      currentPermissionRevision: identity.currentHostedPermissionRevision ?? (() => -1),
      send: (Platform.OS === "web" ? fetch : expoFetch) as typeof fetch,
    });
  }
  if (
    target &&
    (!targetSelectionAvailable(service) || !["pose", "shot-review"].includes(path))
  )
    throw new ServiceError(
      "Player selection is unavailable on this connection.",
      "target_unavailable",
    );
  const selectionHash = target ? await shotTargetHash(target) : undefined;
  const checked = (value: T): T =>
    checkedTargetResponse(value, target, selectionHash, path);
  if (service.hosted) {
    if (!["shot-review", "pose"].includes(path) || typeof body !== "object" || !body)
      throw new ServiceError(
        "This feature is unavailable on the analysis connection.",
        "service_unavailable",
      );
    if (!hostedRequestId)
      throw new ServiceError(
        "Retry your video from the analysis screen.",
        "request_id_required",
      );
    return checked(
      await requestHostedAnalysis<T>({
        base: service.base,
        path,
        body,
        signal,
        requestId: hostedRequestId,
        target,
        shotReviewProvider: shotReviewProvider(service),
        onDispatched: onDispatch,
        identity: () => hostedIdentity(signal),
        send: (Platform.OS === "web" ? fetch : expoFetch) as typeof fetch,
      }),
    );
  }
  const guardedLocal =
    ["chat", "shot-review", "coach", "food", "usage"].includes(path) ||
    (service.accountHosted === true && path === "pose");
  const expectedPairRevision = service.accountRequired
    ? undefined
    : (identity?.pairRevision ??
      (COACH_DEV_ENABLED && service.chatPairToken
        ? (service.chatPairStoreRevision ?? coachPairRevision())
        : undefined));
  const pair =
    guardedLocal && expectedPairRevision !== undefined ? await readCoachPair() : null;
  const session = guardedLocal
    ? service.accountRequired
      ? await getPlayerAiSession()
      : connectedClient
        ? { ...(await connectedClient.auth.getSession()), accountRevision: undefined }
        : null
    : null;
  const user = session?.error ? null : session?.data.session;
  const userToken = user?.access_token;
  const dispatchIdentity = identity ?? {
    userId: service.accountRequired
      ? (service.accountUserId ?? user?.user.id ?? null)
      : (user?.user.id ?? null),
    ...(service.accountRequired
      ? { accountRevision: service.accountRevision ?? session?.accountRevision }
      : {}),
    ...(expectedPairRevision === undefined ? {} : { pairRevision: expectedPairRevision }),
  };
  if (guardedLocal)
    assertCoachRequestIdentity(dispatchIdentity, {
      userId: user?.user.id ?? null,
      ...(service.accountRequired ? { accountRevision: session?.accountRevision } : {}),
      pairRevision: coachPairRevision(),
      pair,
      base: service.base,
      pairToken: service.chatPairToken,
    });
  if (signal.aborted) {
    const error = new Error("Request stopped.");
    error.name = "AbortError";
    throw error;
  }
  const send = Platform.OS === "web" ? fetch : expoFetch;
  if (needsOpenAiPermission) assertOpenAiCoachPermission(identity?.openAiPermission);
  onDispatch();
  const response = await send(`${service.base}/${path}`, {
    method: path === "usage" ? "GET" : "POST",
    ...(path === "usage" ? {} : { body }),
    signal,
    redirect: "error",
    headers: {
      ...(service.accountHosted
        ? accountAuthorization(userToken)
        : { Authorization: `Bearer ${service.token}` }),
      ...((["chat", "shot-review", "coach", "food"].includes(path) ||
        (service.accountHosted && path === "pose")) &&
      hostedRequestId
        ? { "X-Request-ID": hostedRequestId }
        : {}),
      ...(userToken && !service.accountHosted ? { "X-User-Token": userToken } : {}),
      ...(["chat", "shot-review", "coach", "food", "usage"].includes(path) &&
      COACH_DEV_ENABLED &&
      !service.accountRequired &&
      service.chatPairToken &&
      (service.chatPairExpiresAt ?? 0) > Date.now()
        ? { "X-Coach-Pair": service.chatPairToken }
        : {}),
      ...(target ? { "X-Shot-Target": JSON.stringify(target) } : {}),
      ...(json ? { "Content-Type": "application/json" } : {}),
      ...(path === "shot-review" ? { "X-Include-Pose": "1" } : {}),
      ...(path === "shot-review" && shotReviewProvider(service)
        ? { "X-Shot-Review-Provider": shotReviewProvider(service)! }
        : {}),
    },
  });
  async function acceptCurrentIdentity() {
    if (needsOpenAiPermission) assertOpenAiCoachPermission(identity?.openAiPermission);
    if (guardedLocal) {
      const latestSession = service.accountRequired
        ? await getPlayerAiSession()
        : connectedClient
          ? { ...(await connectedClient.auth.getSession()), accountRevision: undefined }
          : null;
      const latestPair =
        dispatchIdentity.pairRevision === undefined ? null : await readCoachPair();
      assertCoachRequestIdentity(dispatchIdentity, {
        userId: latestSession?.error
          ? null
          : (latestSession?.data.session?.user.id ?? null),
        ...(service.accountRequired
          ? { accountRevision: latestSession?.accountRevision }
          : {}),
        pairRevision: coachPairRevision(),
        pair: latestPair,
        base: service.base,
        pairToken: service.chatPairToken,
      });
    }
    if (needsOpenAiPermission) assertOpenAiCoachPermission(identity?.openAiPermission);
    if (signal.aborted)
      throw Object.assign(new Error("Request stopped."), { name: "AbortError" });
  }
  await acceptCurrentIdentity();
  try {
    return checked(await readServiceResponse<T>(response));
  } finally {
    await acceptCurrentIdentity();
  }
}

/** Counts require the existing authenticated connection; no chat or media is uploaded. */
export async function readServiceUsage(
  service: ServiceState,
  signal: AbortSignal,
  identity?: CoachRequestIdentity,
): Promise<AIUsage | null> {
  const send = (Platform.OS === "web" ? fetch : expoFetch) as typeof fetch;
  if (service.hostedCoach) {
    const scope = identity?.userId;
    if (!scope)
      throw new ServiceError("Coach connection is required.", "account_changed");
    return readHostedServiceUsage({
      base: service.base,
      feature: "coach",
      signal,
      send,
      identity: () => hostedCoachIdentity(scope, signal),
      assertCurrent: () => {
        assertHostedCoachAge(identity?.currentHostedAgeBand?.());
        if (hostedCoachIdentityScope() !== scope)
          throw new ServiceError("Coach connection changed.", "account_changed");
      },
    });
  }
  if (service.hosted)
    return readHostedServiceUsage({
      base: service.base,
      feature: "analysis",
      signal,
      send,
      identity: () => hostedIdentity(signal),
      revalidateIdentity: true,
    });
  const pairRevision = coachPairRevision();
  const before = service.accountRequired
    ? await getPlayerAiSession()
    : connectedClient
      ? { ...(await connectedClient.auth.getSession()), accountRevision: undefined }
      : null;
  if (before?.error)
    throw new ServiceError("Usage could not verify this connection.", "auth_required");
  const expected = identity ?? {
    userId: service.accountRequired
      ? (service.accountUserId ?? before?.data.session?.user.id ?? null)
      : (before?.data.session?.user.id ?? null),
    ...(service.accountRequired
      ? { accountRevision: service.accountRevision ?? before?.accountRevision }
      : {}),
    ...(COACH_DEV_ENABLED && service.chatPairToken ? { pairRevision } : {}),
  };
  const value = await performServiceRequest<unknown>(
    service,
    "usage",
    "",
    signal,
    false,
    expected,
  );
  const after = service.accountRequired
    ? await getPlayerAiSession()
    : connectedClient
      ? { ...(await connectedClient.auth.getSession()), accountRevision: undefined }
      : null;
  if (after?.error)
    throw new ServiceError("Usage could not verify this connection.", "auth_required");
  const pair = expected.pairRevision === undefined ? null : await readCoachPair();
  if (signal.aborted)
    throw Object.assign(new Error("Usage refresh stopped."), { name: "AbortError" });
  assertCoachRequestIdentity(expected, {
    userId: after?.data.session?.user.id ?? null,
    ...(service.accountRequired ? { accountRevision: after?.accountRevision } : {}),
    pairRevision: coachPairRevision(),
    pair,
    base: service.base,
    pairToken: service.chatPairToken,
  });
  return readAIUsage(value);
}

export const forgetCoachPair = forgetStoredCoachPair;
/** Billable review uses an existing private connection or signed-in account only. */
export async function prepareShotReview(service: ServiceState, signal: AbortSignal) {
  const clean: ServiceState = {
    ...service,
    chatPairToken: undefined,
    chatPairExpiresAt: undefined,
    chatPairPersisted: undefined,
    chatPairStoreRevision: undefined,
  };
  if (service.hosted) {
    if (!shotReviewProvider(service)) return { status: "service_unavailable" } as const;
    await hostedIdentity(signal);
    return { status: "ready", service: clean } as const;
  }
  if (service.accountRequired) {
    if (!shotReviewProvider(service)) return { status: "service_unavailable" } as const;
    try {
      const player = await getPlayerAiSession();
      if (signal.aborted)
        throw Object.assign(new Error("Stopped"), { name: "AbortError" });
      return {
        status: "ready",
        service: {
          ...clean,
          accountUserId: player.data.session.user.id,
          accountRevision: player.accountRevision,
        },
      } as const;
    } catch (error) {
      if (signal.aborted) throw error;
      return {
        status:
          error instanceof ServiceError && error.code === "auth_required"
            ? "account_required"
            : "restore_failed",
      } as const;
    }
  }
  return prepareShotReviewConnection(
    clean,
    {
      pairingEnabled: COACH_DEV_ENABLED,
      readPair: readCoachPair,
      restorePair: (active, pair) => ({
        ...active,
        chatPairToken: pair.token,
        chatPairExpiresAt: pair.expiresAt,
        chatPairPersisted: coachPairPersisted(),
        chatPairStoreRevision: coachPairRevision(),
      }),
      async signedIn() {
        const session = connectedClient
          ? { ...(await connectedClient.auth.getSession()), accountRevision: undefined }
          : null;
        if (session?.error) throw session.error;
        return Boolean(session?.data.session);
      },
    },
    signal,
  );
}
export async function restoreCoachPair(service: ServiceState): Promise<ServiceState> {
  if (!COACH_DEV_ENABLED) return service;
  const pair = await readCoachPair();
  const clean = {
    ...service,
    chatPairToken: undefined,
    chatPairExpiresAt: undefined,
    chatPairPersisted: undefined,
    chatPairStoreRevision: undefined,
  };
  if (!validCoachPair(pair, service.base)) return clean;
  return {
    ...clean,
    chatPairToken: pair.token,
    chatPairExpiresAt: pair.expiresAt,
    chatPairPersisted: coachPairPersisted(),
    chatPairStoreRevision: coachPairRevision(),
  };
}
export async function pairCoachService(
  service: ServiceState,
  code: string,
  signal: AbortSignal,
) {
  if (
    !COACH_DEV_ENABLED ||
    !service.chatDevAllowed ||
    !service.chatPairRequired ||
    !/^\d{8}$/.test(code)
  )
    throw Error("Enter the eight-digit pairing code.");
  const revision = coachPairRevision();
  const value = await requestService<unknown>(
    service,
    "pair",
    JSON.stringify({ code }),
    signal,
    true,
  );
  if (signal.aborted) {
    const error = new Error("Pairing stopped.");
    error.name = "AbortError";
    throw error;
  }
  const pair = makeCoachPair(service.base, value);
  const saved = await saveCoachPairIfUnchanged(pair, revision);
  if (!saved.applied)
    throw new ServiceError(
      "Your private connection changed. Retry your question using the latest connection.",
      "pair_changed",
    );
  return {
    ...service,
    chatPairToken: pair.token,
    chatPairExpiresAt: pair.expiresAt,
    chatPairPersisted: saved.persisted,
    chatPairStoreRevision: revision + 1,
  };
}
/** Inspect the exported file before analysis, account restoration, or upload. */
export async function validateClipAsset(asset: ImagePickerAsset) {
  const { maxMegabytes, maxBytes, maxDurationSeconds, maxDurationMilliseconds } =
    CLIP_LIMITS;
  const sizeMessage = `Choose a video smaller than ${maxMegabytes} MB. This clip is too large to analyze. Trim it in Photos, then choose it again, or record a shorter clip here.`;
  if (asset.fileSize && asset.fileSize > maxBytes)
    throw new ClipValidationError(sizeMessage);
  if (asset.duration && asset.duration > maxDurationMilliseconds)
    throw new ClipValidationError(
      `Choose a video up to ${maxDurationSeconds} seconds. Trim it in Photos, then choose it again.`,
    );
  // Metadata may omit fileSize. Inspect the same bytes used by SDK 58 upload.
  const file =
    Platform.OS === "web"
      ? (asset.file ?? (await (await fetch(asset.uri)).blob()))
      : new File(asset.uri);
  if (file.size > maxBytes) throw new ClipValidationError(sizeMessage);
  if (!Number.isFinite(file.size) || file.size <= 0)
    throw new ClipValidationError(
      "This video could not be read. Choose it again or record a new clip.",
    );
  return file;
}
export async function clipForm(
  asset: ImagePickerAsset,
  context?: unknown,
  target?: ShotTargetSelection,
) {
  const file = await validateClipAsset(asset);
  if (target)
    await assertTargetUploadSource(file, target, async (bytes) =>
      hex(await digest(CryptoDigestAlgorithm.SHA256, bytes)),
    );
  const form = new FormData();
  if (Platform.OS === "web") form.append("video", file, "recording.mp4");
  // Expo 58 fetch accepts File/Blob parts, not React Native's URI descriptor.
  else form.append("video", file);
  if (context) form.append("context", JSON.stringify(context));
  return form;
}
export type FoodPhotoEstimate = {
  name: string;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  notes: string[];
  source: "openai";
  approximate: true;
  editable: true;
};
/** Explicit user-triggered estimate only. Sends no location, training data or other photos. */
export async function estimateFoodPhoto(
  asset: ImagePickerAsset,
  portionGrams?: number,
  signal?: AbortSignal,
  requestId = randomUUID(),
): Promise<FoodPhotoEstimate> {
  if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024)
    throw new Error("Choose a photo smaller than 5 MB.");
  if (
    portionGrams !== undefined &&
    (!Number.isFinite(portionGrams) || portionGrams < 1 || portionGrams > 5000)
  )
    throw new Error("Portion grams must be between 1 and 5000.");
  const discovered = await discoverService(signal);
  if (!discovered?.aiAvailable)
    throw new Error(
      "AI photo estimates are not connected. You can enter the meal manually.",
    );
  const service = discovered.chatPairRequired
    ? await restoreCoachPair(discovered)
    : discovered;
  const form = new FormData();
  if (Platform.OS === "web") {
    const blob = asset.file ?? (await (await fetch(asset.uri, { signal })).blob());
    if (blob.size > 5 * 1024 * 1024) throw new Error("Choose a photo smaller than 5 MB.");
    form.append("photo", blob, "meal.jpg");
  } else {
    const file = new File(asset.uri);
    if (file.size > 5 * 1024 * 1024) throw new Error("Choose a photo smaller than 5 MB.");
    form.append("photo", file);
  }
  form.append(
    "context",
    JSON.stringify(portionGrams === undefined ? {} : { portionGrams }),
  );
  const abort = signal ? null : new AbortController();
  const timer = abort ? setTimeout(() => abort.abort(), 95000) : null;
  try {
    return await requestService<FoodPhotoEstimate>(
      service,
      "food",
      form,
      signal ?? abort!.signal,
      false,
      undefined,
      requestId,
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
}
async function sourceFileHash(file: Blob | File) {
  const buffer = await file.arrayBuffer();
  return hex(await digest(CryptoDigestAlgorithm.SHA256, buffer));
}
export async function shotSourceHash(asset: ImagePickerAsset) {
  return sourceFileHash(await validateClipAsset(asset));
}
export async function shotTargetHash(selection: ShotTargetSelection) {
  return hex(await digest(CryptoDigestAlgorithm.SHA256, targetSelectionBytes(selection)));
}
