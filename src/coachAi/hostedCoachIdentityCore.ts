import { CoachIdentityError } from "./hostedCoachFailure";

export type CoachGuestSession = {
  userId: string;
  refreshToken: string;
  idToken: string;
  expiresAt: number;
};
type StoredGuest = Pick<CoachGuestSession, "userId" | "refreshToken">;
const interrupted = () =>
  Object.assign(
    new Error("Your Coach connection changed. Send again to review sharing."),
    { code: "account_changed" },
  );

/** Auth REST is a lower-trust chat identity, never media attestation or a provider key. */
export function createCoachGuestIdentity(options: {
  apiKey: string;
  projectId: string;
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
  remove: () => Promise<void>;
  send: typeof fetch;
  now?: () => number;
}) {
  let revision = 0;
  let session: CoachGuestSession | null = null;
  let pending: Promise<CoachGuestSession> | null = null;
  let resetting = false;
  let storageFailure = false;
  let resetTask: Promise<void> | null = null;
  const now = options.now ?? Date.now;
  function validStored(value: unknown): value is StoredGuest {
    return Boolean(
      value &&
      typeof value === "object" &&
      "userId" in value &&
      typeof value.userId === "string" &&
      /^[A-Za-z0-9_-]{1,128}$/.test(value.userId) &&
      "refreshToken" in value &&
      typeof value.refreshToken === "string" &&
      value.refreshToken.length >= 20 &&
      value.refreshToken.length <= 8192,
    );
  }
  async function load(expected: number): Promise<CoachGuestSession> {
    let raw: string | null;
    try {
      raw = await options.read();
    } catch {
      throw new CoachIdentityError(
        "coach_identity_storage",
        "Coach could not read this device's connection. Unlock your device or choose Reconnect Coach.",
      );
    }
    if (expected !== revision) throw interrupted();
    let stored: StoredGuest | null = null;
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!validStored(parsed)) throw Error();
        stored = parsed;
      } catch {
        throw new CoachIdentityError(
          "coach_identity_corrupt",
          "Coach could not restore this device's connection. Choose Reconnect Coach to try a fresh connection.",
        );
      }
    }
    const refresh = Boolean(stored);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let data: Record<string, unknown>;
    try {
      const response = await options.send(
        refresh
          ? `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(options.apiKey)}`
          : `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(options.apiKey)}`,
        {
          method: "POST",
          signal: controller.signal,
          redirect: "error",
          headers: {
            "Content-Type": refresh
              ? "application/x-www-form-urlencoded"
              : "application/json",
          },
          body: refresh
            ? `grant_type=refresh_token&refresh_token=${encodeURIComponent(stored!.refreshToken)}`
            : JSON.stringify({ returnSecureToken: true }),
        },
      );
      const parsed: unknown = await response.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error();
      data = parsed as Record<string, unknown>;
      // Never replace a revoked/expired account with another anonymous UID to evade quotas.
      if (!response.ok) {
        const detail =
          data.error && typeof data.error === "object" && "message" in data.error
            ? data.error.message
            : null;
        const invalidIdentity =
          typeof detail === "string" &&
          [
            "INVALID_REFRESH_TOKEN",
            "TOKEN_EXPIRED",
            "USER_DISABLED",
            "USER_NOT_FOUND",
            "INVALID_ID_TOKEN",
          ].includes(detail);
        throw new CoachIdentityError(
          invalidIdentity ? "coach_identity_auth" : "coach_identity_unavailable",
          "Coach could not verify this device's connection. Try again later.",
        );
      }
    } catch (error) {
      if (expected !== revision) throw interrupted();
      if (error instanceof CoachIdentityError) throw error;
      throw new CoachIdentityError(
        "coach_identity_unavailable",
        "Coach could not verify this device's connection. Try again later.",
      );
    } finally {
      clearTimeout(timer);
    }
    const userId = refresh ? data.user_id : data.localId;
    const refreshToken = refresh ? data.refresh_token : data.refreshToken;
    const idToken = refresh ? data.id_token : data.idToken;
    const lifetime = Number(refresh ? data.expires_in : data.expiresIn);
    if (
      !validStored({ userId, refreshToken }) ||
      typeof idToken !== "string" ||
      idToken.length < 20 ||
      idToken.length > 8192 ||
      !Number.isFinite(lifetime) ||
      lifetime < 60 ||
      lifetime > 86400 ||
      (stored && stored.userId !== userId)
    )
      throw new CoachIdentityError(
        "coach_identity_invalid_response",
        "Coach returned an invalid device connection.",
      );
    const next = {
      userId: userId as string,
      refreshToken: refreshToken as string,
      idToken,
      expiresAt: now() + lifetime * 1000,
    };
    if (expected !== revision) throw interrupted();
    try {
      await options.write(JSON.stringify({ userId, refreshToken }));
    } catch {
      storageFailure = true;
      throw new CoachIdentityError(
        "coach_identity_storage",
        "Coach could not save this device's connection. Unlock your device and try again.",
      );
    }
    if (expected !== revision) {
      await options.remove();
      throw interrupted();
    }
    session = next;
    return next;
  }
  return {
    scope: () => `firebase-guest:${options.projectId}:${revision}`,
    async get(expectedScope: string): Promise<CoachGuestSession> {
      if (resetting || expectedScope !== this.scope()) throw interrupted();
      if (storageFailure)
        throw new CoachIdentityError(
          "coach_identity_storage",
          "Coach could not save this device's connection. Choose Reconnect Coach to try a fresh connection.",
        );
      if (session && session.expiresAt > now() + 60000) return session;
      if (!pending) {
        const expected = revision;
        pending = load(expected).finally(() => {
          if (expected === revision) pending = null;
        });
      }
      const value = await pending;
      if (expectedScope !== this.scope()) throw interrupted();
      return value;
    },
    reset(): Promise<void> {
      if (resetTask) return resetTask;
      resetting = true;
      revision += 1;
      session = null;
      const previous = pending;
      pending = null;
      // Fence old writes before allowing a fresh account; failures still remove local tokens.
      resetTask = (async () => {
        try {
          await previous?.catch(() => {});
          await options.remove();
          storageFailure = false;
        } finally {
          resetting = false;
          resetTask = null;
        }
      })();
      return resetTask;
    },
  };
}
