import { assertAppleProof, type NativeAppleRuntime } from "./nativeAppleCore";
import type { SocialUser } from "./networkTypes";
import {
  oauthCodeFromCallback,
  oauthIssue,
  type AccountOAuthProvider,
  type OAuthRuntime,
} from "./oauthCore";
type Session = {
  user: SocialUser;
  idToken: string;
  refreshToken: string;
  expiresAt: number;
};
type Options = {
  apiKey: string;
  endpoint: string;
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
  remove: () => Promise<void>;
  send: typeof fetch;
  now?: () => number;
};
export function createSocialConnection(options: Options) {
  let session: Session | null = null,
    pending: SocialUser | null = null;
  let baseAllowed = false;
  let onboardingAccess: object | null = null;
  let hydrated = false,
    allowed = false,
    revision = 0,
    loading = false,
    error = "";
  let sessionPersistenceIssue = false;
  let snapshot = {
    user: null as SocialUser | null,
    loading,
    error,
    sessionPersistenceIssue,
  };
  const listeners = new Set<() => void>();
  const now = options.now ?? Date.now;
  let storageQueue: Promise<unknown> = Promise.resolve();
  let hydrating: { revision: number; task: Promise<void> } | null = null;
  let refreshing: {
    revision: number;
    refreshToken: string;
    task: Promise<string>;
  } | null = null;
  let emailChallenge: { email: string; revision: number } | null = null;
  let acceptingEmailCode: number | null = null;
  const emailCodes = new Map<string, { nextAt: number; issued: boolean }>();
  function rememberEmailCode(email: string, issued: boolean) {
    emailCodes.delete(email);
    emailCodes.set(email, { nextAt: now() + 60000, issued });
    if (emailCodes.size > 8) emailCodes.delete(emailCodes.keys().next().value!);
  }
  let requestingCode: { email: string; revision: number; task: Promise<void> } | null =
    null;
  let verifyingCode: {
    email: string;
    code: string;
    revision: number;
    task: Promise<SocialUser>;
  } | null = null;
  function codeError(message: string, code: string, retryAfterSeconds?: number) {
    return Object.assign(new Error(message), {
      code,
      ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
    });
  }
  function codeEmail(value: string) {
    const email = value.trim().toLowerCase();
    if (
      email.length > 254 ||
      !/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$/.test(email)
    )
      throw codeError("Enter a valid email address.", "email_address_invalid");
    return email;
  }
  function cancelEmailCode(): "cancelled" | "accepted" | "idle" {
    if (acceptingEmailCode === revision) return "accepted";
    if (
      emailChallenge?.revision === revision ||
      requestingCode?.revision === revision ||
      verifyingCode?.revision === revision
    ) {
      revision++;
      emailChallenge = null;
      loading = false;
      emit();
      return "cancelled";
    }
    return "idle";
  }
  async function requestEmailCode(value: string) {
    assertAccess();
    const email = codeEmail(value);
    if (requestingCode?.email === email && requestingCode.revision === revision)
      return requestingCode.task;
    const previous = emailCodes.get(email);
    const remaining = Math.ceil(((previous?.nextAt ?? 0) - now()) / 1000);
    if (remaining > 0 && !previous?.issued)
      throw codeError(
        "Too many email requests. Try again later.",
        "over_email_send_rate_limit",
        remaining,
      );
    const captured = ++revision;
    emailChallenge = previous?.issued ? { email, revision: captured } : null;
    // Back -> Continue can reopen an already-issued code without sending again.
    if (remaining > 0) {
      loading = false;
      error = "";
      emit();
      return;
    }
    loading = true;
    error = "";
    emit();
    const task = (async () => {
      try {
        await request("/auth/v1/otp", { email, create_user: true }, captured);
        assertAccess(captured);
        emailChallenge = { email, revision: captured };
        rememberEmailCode(email, true);
      } catch (failure) {
        if (
          captured === revision &&
          (failure as { code?: string })?.code === "over_email_send_rate_limit"
        )
          rememberEmailCode(email, previous?.issued ?? false);
        throw failure;
      } finally {
        if (captured === revision) {
          loading = false;
          emit();
        }
      }
    })();
    const flight = { email, revision: captured, task };
    requestingCode = flight;
    try {
      await task;
    } finally {
      if (requestingCode === flight) requestingCode = null;
    }
  }
  async function verifyEmailCode(value: string, valueCode: string) {
    assertAccess();
    const email = codeEmail(value);
    const code = valueCode.trim();
    if (!/^\d{6,10}$/.test(code))
      throw codeError("Enter the code from your email.", "otp_expired");
    const captured = revision;
    if (emailChallenge?.email !== email || emailChallenge.revision !== captured)
      throw codeError("Request a new code to continue.", "otp_expired");
    if (requestingCode?.revision === captured)
      throw codeError(
        "Wait for the current account action to finish.",
        "request_in_progress",
      );
    if (verifyingCode?.revision === captured) {
      if (verifyingCode.email === email && verifyingCode.code === code)
        return verifyingCode.task;
      throw codeError(
        "Wait for the current account action to finish.",
        "request_in_progress",
      );
    }
    loading = true;
    emit();
    const task = (async () => {
      try {
        const result = await request(
          "/auth/v1/verify",
          { type: "email", email, token: code },
          captured,
        );
        if (
          typeof result?.user?.id !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            result.user.id,
          ) ||
          typeof result.access_token !== "string" ||
          !result.access_token ||
          typeof result.refresh_token !== "string" ||
          !result.refresh_token ||
          !Number.isFinite(Number(result.expires_in)) ||
          Number(result.expires_in) <= 0
        )
          throw Error("Could not restore your account. Sign in again.");
        const user = await request(
          "/auth/v1/user",
          undefined,
          captured,
          result.access_token,
          "GET",
        );
        if (
          user?.id !== result.user.id ||
          typeof user.email !== "string" ||
          user.email.trim().toLowerCase() !== email ||
          typeof user.email_confirmed_at !== "string" ||
          !user.email_confirmed_at.trim() ||
          user.is_anonymous !== false
        )
          throw Error("Could not verify your account. Request a new code.");
        const verified = await save({ ...result, user }, captured, undefined, true);
        emailCodes.delete(email);
        return verified;
      } finally {
        if (captured === revision) {
          loading = false;
          emit();
        }
      }
    })();
    const flight = { email, code, revision: captured, task };
    verifyingCode = flight;
    try {
      return await task;
    } finally {
      if (verifyingCode === flight) verifyingCode = null;
    }
  }
  let oauthAttempt: { revision: number; runtime: Pick<OAuthRuntime, "dismiss"> } | null =
    null;
  function cancelOAuth(): "cancelled" | "accepted" | "idle" {
    if (acceptingEmailCode === revision) return "accepted";
    if (!oauthAttempt || oauthAttempt.revision !== revision) return "idle";
    const attempt = oauthAttempt;
    oauthAttempt = null;
    revision++;
    loading = false;
    try {
      attempt.runtime.dismiss();
    } catch {}
    emit();
    return "cancelled";
  }
  async function signInWithOAuth(provider: AccountOAuthProvider, runtime: OAuthRuntime) {
    assertAccess();
    if (oauthAttempt?.revision === revision) throw oauthIssue("request_in_progress");
    const captured = ++revision;
    emailChallenge = null;
    const attempt = { revision: captured, runtime };
    oauthAttempt = attempt;
    loading = true;
    error = "";
    emit();
    try {
      const settings = await request(
        "/auth/v1/settings",
        undefined,
        captured,
        undefined,
        "GET",
      );
      if (settings?.external?.[provider] !== true)
        throw oauthIssue("oauth_provider_unavailable");
      const proof = await runtime.createProof();
      assertAccess(captured);
      if (
        !/^[A-Za-z0-9_-]{43,128}$/.test(proof.verifier) ||
        !/^[A-Za-z0-9_-]{43}$/.test(proof.challenge) ||
        !/^[A-Za-z0-9_-]{32,128}$/.test(proof.state)
      )
        throw oauthIssue("oauth_callback_invalid");
      const callback = new URL(runtime.redirectUri);
      if (
        callback.hash ||
        callback.search ||
        callback.username ||
        callback.password ||
        !["https:", "http:", "breakaway:"].includes(callback.protocol) ||
        (callback.protocol === "http:" &&
          !["localhost", "127.0.0.1"].includes(callback.hostname))
      )
        throw oauthIssue("oauth_callback_invalid");
      callback.searchParams.set("breakaway_state", proof.state);
      const authorize = new URL(options.endpoint + "/auth/v1/authorize");
      authorize.searchParams.set("provider", provider);
      authorize.searchParams.set("redirect_to", callback.toString());
      authorize.searchParams.set("code_challenge", proof.challenge);
      authorize.searchParams.set("code_challenge_method", "s256");
      const result = await runtime.open(authorize.toString(), runtime.redirectUri);
      assertAccess(captured);
      if (result.type !== "success" || !result.url) throw oauthIssue("oauth_cancelled");
      const code = oauthCodeFromCallback(result.url, runtime.redirectUri, proof.state);
      const credentials = await request(
        "/auth/v1/token?grant_type=pkce",
        {
          auth_code: code,
          code_verifier: proof.verifier,
        },
        captured,
      );
      return await acceptProviderSession(credentials, captured);
    } finally {
      if (oauthAttempt === attempt) oauthAttempt = null;
      if (captured === revision) {
        loading = false;
        emit();
      }
    }
  }
  async function acceptProviderSession(
    credentials: Record<string, any>,
    captured: number,
  ) {
    if (
      typeof credentials?.user?.id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        credentials.user.id,
      ) ||
      typeof credentials.access_token !== "string" ||
      !credentials.access_token ||
      typeof credentials.refresh_token !== "string" ||
      !credentials.refresh_token ||
      !Number.isFinite(Number(credentials.expires_in)) ||
      Number(credentials.expires_in) <= 0
    )
      throw oauthIssue("oauth_session_invalid");
    const user = await request(
      "/auth/v1/user",
      undefined,
      captured,
      credentials.access_token,
      "GET",
    );
    if (
      user?.id !== credentials.user.id ||
      typeof user.email !== "string" ||
      !user.email.trim() ||
      typeof user.email_confirmed_at !== "string" ||
      !user.email_confirmed_at.trim() ||
      user.is_anonymous !== false
    )
      throw oauthIssue("oauth_session_invalid");
    return await save({ ...credentials, user }, captured, undefined, true);
  }
  async function signInWithApple(runtime: NativeAppleRuntime) {
    assertAccess();
    if (oauthAttempt?.revision === revision) throw oauthIssue("request_in_progress");
    const captured = ++revision;
    emailChallenge = null;
    const attempt = { revision: captured, runtime };
    oauthAttempt = attempt;
    loading = true;
    error = "";
    emit();
    try {
      const settings = await request(
        "/auth/v1/settings",
        undefined,
        captured,
        undefined,
        "GET",
      );
      if (settings?.external?.apple !== true)
        throw oauthIssue("oauth_provider_unavailable");
      const proof = await runtime.createProof();
      assertAccess(captured);
      assertAppleProof(proof);
      const credential = await runtime.authenticate(
        {
          hashedNonce: proof.hashedNonce,
          state: proof.state,
        },
        () => assertAccess(captured),
      );
      assertAccess(captured);
      if (
        credential.state !== proof.state ||
        typeof credential.identityToken !== "string" ||
        !credential.identityToken ||
        credential.identityToken.length > 16384
      )
        throw oauthIssue("oauth_callback_invalid");
      // Supabase validates Apple's signature, issuer, configured bundle audience,
      // expiry and SHA256(raw nonce). The raw Apple token never becomes a session.
      const credentials = await request(
        "/auth/v1/token?grant_type=id_token",
        {
          provider: "apple",
          id_token: credential.identityToken,
          nonce: proof.rawNonce,
        },
        captured,
      );
      return await acceptProviderSession(credentials, captured);
    } finally {
      if (oauthAttempt === attempt) oauthAttempt = null;
      if (captured === revision) {
        loading = false;
        emit();
      }
    }
  }
  function storage<T>(work: () => Promise<T>) {
    const next = storageQueue.then(work, work);
    storageQueue = next.catch(() => {});
    return next;
  }
  function emit() {
    snapshot = {
      user: allowed ? (session?.user ?? pending) : null,
      loading,
      error,
      sessionPersistenceIssue,
    };
    for (const listener of listeners) listener();
  }
  function assertAccess(captured = revision) {
    if (!allowed) throw Error("Shared players require an age answer of 13 or older.");
    if (captured !== revision) throw Error("Your account changed. Try again.");
  }
  async function request(
    path: string,
    body: unknown,
    captured: number,
    token?: string,
    method = "POST",
  ) {
    assertAccess(captured);
    const response = await options.send(options.endpoint + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        apikey: options.apiKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(method === "GET" ? {} : { body: JSON.stringify(body) }),
    });
    assertAccess(captured);
    let result: any;
    try {
      result = await response.json();
    } catch {
      assertAccess(captured);
      throw Error("Player accounts are temporarily unavailable. Try again later.");
    }
    assertAccess(captured);
    if (!response.ok) {
      const code =
        typeof result?.error_code === "string"
          ? result.error_code
          : typeof result?.code === "string"
            ? result.code
            : "";
      const messages: Record<string, string> = {
        invalid_credentials: "Check your email and password.",
        email_not_confirmed: "Verify your email, then sign in again.",
        email_address_not_authorized:
          "Account email delivery is not ready. Try again later.",
        over_email_send_rate_limit: "Too many email requests. Try again later.",
        over_request_rate_limit: "Too many account requests. Try again later.",
        user_banned: "This account is unavailable.",
        otp_expired: "That code expired. Request a new code.",
        weak_password: "Use a stronger password.",
      };
      const failure = new Error(
        messages[code] ??
          (typeof result?.message === "string"
            ? result.message
            : typeof result?.msg === "string"
              ? result.msg
              : "Shared players are temporarily unavailable. Try again."),
      );
      if (/^[a-z_]{1,80}$/.test(code)) Object.assign(failure, { code });
      throw failure;
    }
    return result;
  }
  function userOf(user: Record<string, unknown>): SocialUser {
    return {
      id: String(user.id),
      email: typeof user.email === "string" ? user.email : "",
      verified: typeof user.email_confirmed_at === "string",
    };
  }
  async function load(captured: number) {
    if (hydrated) return;
    if (hydrating?.revision === captured) return hydrating.task;
    const task = (async () => {
      const raw = await options.read();
      assertAccess(captured);
      if (raw) {
        try {
          const stored = JSON.parse(raw);
          // An interrupted pre-acceptance code write can only restore prior auth.
          const value = (
            stored?.pendingEmailCode === true ? stored.previous : stored
          ) as Session | null;
          if (value === null) {
            hydrated = true;
            emit();
            return;
          }
          if (
            value?.user?.id &&
            typeof value.user.email === "string" &&
            typeof value.idToken === "string" &&
            typeof value.refreshToken === "string" &&
            Number.isFinite(value.expiresAt)
          )
            session = value;
          else throw Error();
        } catch {
          throw Error(
            "The saved player account could not be read. Sign out, then sign in again.",
          );
        }
      }
      hydrated = true;
      emit();
    })();
    const flight = { revision: captured, task };
    hydrating = flight;
    try {
      await task;
    } finally {
      if (hydrating === flight) hydrating = null;
    }
  }
  async function save(
    result: Record<string, any>,
    captured: number,
    expectedRefreshToken?: string,
    emailCode = false,
  ) {
    // A code challenge may start before the screen's initial account load finishes.
    // Preserve real stored prior auth before replacing anything with a staged write.
    if (emailCode) await load(captured);
    assertAccess(captured);
    if (
      !result.user?.id ||
      !result.access_token ||
      !result.refresh_token ||
      !Number.isFinite(Number(result.expires_in))
    )
      throw Error("Could not restore your account. Sign in again.");
    const next: Session = {
      user: userOf(result.user),
      idToken: result.access_token,
      refreshToken: result.refresh_token,
      expiresAt: now() + Number(result.expires_in) * 1000,
    };
    await storage(async () => {
      assertAccess(captured);
      if (expectedRefreshToken && session?.refreshToken !== expectedRefreshToken) return;
      if (emailCode) {
        // No new credentials enter storage until the challenge has been accepted.
        await options.write(
          JSON.stringify({ pendingEmailCode: true, previous: session }),
        );
        try {
          assertAccess(captured);
        } catch (failure) {
          // Cleanup is best effort: the envelope remains safe to hydrate if it fails.
          try {
            if (session) await options.write(JSON.stringify(session));
            else await options.remove();
          } catch {}
          throw failure;
        }
        // Acceptance boundary: Back can no longer cancel this verified auth.
        emailChallenge = null;
        acceptingEmailCode = captured;
        if (passwordFlight === captured) acceptedPasswordFlight = captured;
        session = next;
        pending = null;
        hydrated = true;
        sessionPersistenceIssue = false;
        emit();
        try {
          await options.write(JSON.stringify(next));
        } catch {
          // Auth is already accepted and the OTP consumed; keep this live session.
          if (captured === revision) sessionPersistenceIssue = true;
        } finally {
          if (acceptingEmailCode === captured) acceptingEmailCode = null;
        }
        assertAccess(captured);
        return;
      }
      await options.write(JSON.stringify(next));
      assertAccess(captured);
      session = next;
      pending = null;
      hydrated = true;
      sessionPersistenceIssue = false;
    });
    assertAccess(captured);
    emit();
    return next.user;
  }
  async function token(captured: number, force = false) {
    await load(captured);
    assertAccess(captured);
    if (!session) throw Error("Sign in to use shared players.");
    if (force || session.expiresAt <= now() + 60000) {
      const current = session;
      if (
        refreshing?.revision === captured &&
        refreshing.refreshToken === current.refreshToken
      )
        return refreshing.task;
      const task = (async () => {
        const result = await request(
          "/auth/v1/token?grant_type=refresh_token",
          { refresh_token: current.refreshToken },
          captured,
        );
        assertAccess(captured);
        if (result.user?.id !== current.user.id)
          throw Error("Sign in again to continue.");
        await save(result, captured, current.refreshToken);
        assertAccess(captured);
        if (!session || session.user.id !== current.user.id)
          throw Error("Sign in again to continue.");
        return session.idToken;
      })();
      const flight = { revision: captured, refreshToken: current.refreshToken, task };
      refreshing = flight;
      try {
        return await task;
      } finally {
        if (refreshing === flight) refreshing = null;
      }
    }
    return session.idToken;
  }
  async function refresh() {
    const captured = revision;
    assertAccess(captured);
    loading = true;
    error = "";
    emit();
    try {
      await load(captured);
      if (!session) return pending;
      const idToken = await token(captured);
      const user = await request("/auth/v1/user", undefined, captured, idToken, "GET");
      if (user.id !== session.user.id) throw Error("Sign in again to continue.");
      await storage(async () => {
        assertAccess(captured);
        if (!session || session.user.id !== user.id)
          throw Error("Your account changed. Try again.");
        const next = { ...session, user: userOf(user) };
        await options.write(JSON.stringify(next));
        assertAccess(captured);
        session = next;
        sessionPersistenceIssue = false;
      });
      assertAccess(captured);
      emit();
      return session.user;
    } catch (failure) {
      if (captured === revision) {
        error =
          failure instanceof Error ? failure.message : "Could not check your account.";
        emit();
      }
      throw failure;
    } finally {
      if (captured === revision) {
        loading = false;
        emit();
      }
    }
  }
  let passwordFlight: number | null = null;
  let acceptedPasswordFlight: number | null = null;
  function cancelPasswordSignIn(): "cancelled" | "accepted" | "idle" {
    if (passwordFlight !== revision) return "idle";
    if (acceptedPasswordFlight === revision) return "accepted";
    revision++;
    passwordFlight = null;
    loading = false;
    emit();
    return "cancelled";
  }
  async function signIn(email: string, password: string, signup = false) {
    assertAccess();
    const captured = ++revision;
    if (!signup) passwordFlight = captured;
    session = null;
    pending = null;
    hydrated = true;
    loading = true;
    error = "";
    emit();
    try {
      await storage(() => options.remove());
      assertAccess(captured);
      const result = await request(
        signup ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password",
        { email: email.trim(), password },
        captured,
      );
      if (signup && !result.access_token) {
        // GoTrue returns a bare user for confirmation-required signup; SDKs wrap it.
        const signupUser = result.user ?? result;
        if (!signupUser?.id)
          throw Error(
            "Check your email to continue, or sign in if you already have an account.",
          );
        await storage(() => options.remove());
        assertAccess(captured);
        session = null;
        hydrated = true;
        pending = userOf(signupUser);
        emit();
        return pending;
      }
      await save(result, captured, undefined, !signup);
      return (await refresh())!;
    } finally {
      if (passwordFlight === captured) passwordFlight = null;
      if (acceptedPasswordFlight === captured) acceptedPasswordFlight = null;
      if (captured === revision) {
        loading = false;
        emit();
      }
    }
  }
  async function call<T>(action: string, body: unknown, captured = revision): Promise<T> {
    const idToken = await token(captured);
    if (!session?.user.verified)
      throw Error("Verify your email, then check your account again.");
    return (await request(
      "/rest/v1/rpc/breakaway_social_call",
      { action, body },
      captured,
      idToken,
    )) as T;
  }
  function updateAllowed() {
    const next = baseAllowed || onboardingAccess !== null;
    if (allowed !== next) {
      if (!next) cancelOAuth();
      allowed = next;
      revision++;
      loading = false;
      emit();
    }
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    getRevision: () => revision,
    isAllowed: () => allowed,
    async getAiCredential() {
      const captured = revision;
      try {
        assertAccess(captured);
        await load(captured);
        assertAccess(captured);
        if (!session?.user.verified)
          throw Object.assign(new Error("Sign in and verify your player account."), {
            code: "auth_required",
          });
        const accessToken = await token(captured);
        assertAccess(captured);
        if (!session?.user.verified)
          throw Object.assign(new Error("Verify your player account."), {
            code: "auth_required",
          });
        return { userId: session.user.id, accessToken, revision: captured };
      } catch (failure) {
        if (captured !== revision)
          throw Object.assign(new Error("Your account changed."), {
            code: "account_changed",
          });
        if (!allowed)
          throw Object.assign(new Error("Sign in and verify your player account."), {
            code: "auth_required",
          });
        throw failure;
      }
    },
    assertAccess,
    grantOnboardingAccess(ageBand: string | undefined) {
      if (ageBand !== "adult" && ageBand !== "13to17")
        throw Error("Player accounts require an age answer of 13 or older.");
      const lease = {};
      onboardingAccess = lease;
      updateAllowed();
      return () => {
        if (onboardingAccess !== lease) return;
        onboardingAccess = null;
        cancelEmailCode();
        cancelOAuth();
        updateAllowed();
      };
    },
    setAllowed(next: boolean) {
      baseAllowed = next;
      updateAllowed();
    },
    refresh,
    call,
    signIn: (email: string, password: string) => signIn(email, password),
    signUp: (email: string, password: string) => signIn(email, password, true),
    signInWithOAuth,
    signInWithApple,
    cancelOAuth,
    requestEmailCode,
    verifyEmailCode,
    cancelEmailCode,
    cancelPasswordSignIn,
    async signOut() {
      cancelOAuth();
      revision++;
      session = null;
      pending = null;
      hydrated = true;
      loading = false;
      error = "";
      sessionPersistenceIssue = false;
      emit();
      await storage(() => options.remove());
    },
    async resetPassword(email: string) {
      await request("/auth/v1/recover", { email: email.trim() }, revision);
    },
    async resendVerification(address?: string) {
      const email = address?.trim() || session?.user.email || pending?.email;
      if (!email) throw Error("Enter your email and create an account or sign in first.");
      await request("/auth/v1/resend", { type: "signup", email }, revision);
    },
    async verifyEmail(email: string, code: string) {
      const captured = ++revision;
      const result = await request(
        "/auth/v1/verify",
        { type: "signup", email: email.trim(), token: code.trim() },
        captured,
      );
      return save(result, captured);
    },
    async recoverPassword(email: string, code: string, password: string) {
      const captured = ++revision;
      const result = await request(
        "/auth/v1/verify",
        { type: "recovery", email: email.trim(), token: code.trim() },
        captured,
      );
      await save(result, captured);
      await request("/auth/v1/user", { password }, captured, result.access_token, "PUT");
      await refresh();
    },
  };
}
