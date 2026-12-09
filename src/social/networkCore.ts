import type { SocialUser } from "./networkTypes";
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
  let hydrated = false,
    allowed = false,
    revision = 0,
    loading = false,
    error = "";
  let snapshot = { user: null as SocialUser | null, loading, error };
  const listeners = new Set<() => void>();
  const now = options.now ?? Date.now;
  let storageQueue: Promise<unknown> = Promise.resolve();
  function storage<T>(work: () => Promise<T>) {
    const next = storageQueue.then(work, work);
    storageQueue = next.catch(() => {});
    return next;
  }
  function emit() {
    snapshot = { user: allowed ? (session?.user ?? pending) : null, loading, error };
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
    const result = await response.json();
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
        user_banned: "This account is unavailable.",
        otp_expired: "That code expired. Request a new code.",
        weak_password: "Use a stronger password.",
      };
      throw Error(
        messages[code] ??
          (typeof result?.message === "string"
            ? result.message
            : typeof result?.msg === "string"
              ? result.msg
              : "Shared players are temporarily unavailable. Try again."),
      );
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
    const raw = await options.read();
    assertAccess(captured);
    if (raw) {
      try {
        const value = JSON.parse(raw) as Session;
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
  }
  async function save(result: Record<string, any>, captured: number) {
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
      await options.write(JSON.stringify(next));
    });
    assertAccess(captured);
    session = next;
    pending = null;
    hydrated = true;
    emit();
    return next.user;
  }
  async function token(captured: number, force = false) {
    await load(captured);
    assertAccess(captured);
    if (!session) throw Error("Sign in to use shared players.");
    if (force || session.expiresAt <= now() + 60000) {
      const previous = session.user.id;
      const result = await request(
        "/auth/v1/token?grant_type=refresh_token",
        { refresh_token: session.refreshToken },
        captured,
      );
      if (result.user?.id !== previous) throw Error("Sign in again to continue.");
      await save(result, captured);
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
      const next = { ...session, user: userOf(user) };
      await storage(async () => {
        assertAccess(captured);
        await options.write(JSON.stringify(next));
      });
      assertAccess(captured);
      session = next;
      emit();
      return next.user;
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
  async function signIn(email: string, password: string, signup = false) {
    assertAccess();
    const captured = ++revision;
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
      await save(result, captured);
      return (await refresh())!;
    } finally {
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
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    getRevision: () => revision,
    assertAccess,
    setAllowed(next: boolean) {
      if (allowed !== next) {
        allowed = next;
        revision++;
        loading = false;
        emit();
      }
    },
    refresh,
    call,
    signIn: (email: string, password: string) => signIn(email, password),
    signUp: (email: string, password: string) => signIn(email, password, true),
    async signOut() {
      revision++;
      session = null;
      pending = null;
      hydrated = true;
      loading = false;
      error = "";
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
