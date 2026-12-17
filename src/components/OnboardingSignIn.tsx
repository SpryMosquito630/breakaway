import { AccountPassword } from "./AccountPassword";
import { accountAppleRuntime } from "../social/nativeApple";
import { useAppleAccountButton } from "./useAppleAccountButton";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AccountEntry } from "./AccountEntry";
import { AccountCode } from "./AccountCode";
import { accountEntryCopy } from "../i18n/accountEntry";
import { socialCopy, socialIssueKey } from "../i18n/social";
import { useLocale } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { socialConnection } from "../social/network";
import { accountOAuthRuntime } from "../social/oauth";
import type { AccountOAuthProvider } from "../social/oauthCore";

export type OnboardingSignInHandle = { back: () => boolean };

export function OnboardingSignIn({
  ref,
  onContinue,
  verified,
}: {
  ref?: Ref<OnboardingSignInHandle>;
  onContinue: () => void;
  verified: boolean;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const copy = accountEntryCopy(locale);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"email" | "code" | "password">("email");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const generation = useRef(0);
  const mounted = useRef(true);
  const [error, setError] = useState("");
  const [codeRejected, setCodeRejected] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current++;
      socialConnection?.cancelEmailCode();
      socialConnection?.cancelOAuth();
      socialConnection?.cancelPasswordSignIn();
    };
  }, []);
  useEffect(() => {
    if (mode !== "code" || resendAt <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [mode, resendAt]);
  function changeEmail() {
    if (
      socialConnection?.cancelPasswordSignIn() === "accepted" ||
      socialConnection?.cancelEmailCode() === "accepted"
    )
      return;
    generation.current++;
    busyRef.current = false;
    setBusy(false);
    setCode("");
    setPassword("");
    setError("");
    setCodeRejected(false);
    setMode("email");
  }
  useImperativeHandle(
    ref,
    () => ({
      back() {
        if (mode !== "code" && mode !== "password") return false;
        // Consume Back even after verification acceptance, when cancelling is no
        // longer safe. The completed session will advance through its own callback.
        changeEmail();
        return true;
      },
    }),
    [mode],
  );
  async function run(
    action: (current: () => boolean) => Promise<void>,
    provider?: AccountOAuthProvider,
    codeVerification = false,
  ) {
    if (busyRef.current) return;
    const captured = generation.current;
    const current = () => mounted.current && generation.current === captured;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setCodeRejected(false);
    try {
      if (!socialConnection) throw Object.assign(Error(), { code: "auth_unavailable" });
      await action(current);
    } catch (failure) {
      if (current()) {
        const code = (failure as { code?: string })?.code;
        setCodeRejected(codeVerification && socialIssueKey(failure) === "invalidCode");
        setError(
          code === "oauth_provider_unavailable"
            ? copy.providerUnavailable(provider === "apple" ? "Apple" : "Google")
            : code === "apple_requires_installed_ios"
              ? copy.appleInstalled
              : code === "apple_unavailable"
                ? copy.appleUnavailable
                : code === "oauth_requires_build"
                  ? copy.providerBuild
                  : code === "oauth_cancelled"
                    ? copy.providerCancelled
                    : provider
                      ? copy.providerFailed
                      : socialCopy(socialIssueKey(failure), locale),
        );
        const seconds = (failure as { retryAfterSeconds?: number })?.retryAfterSeconds;
        if (seconds) {
          setNow(Date.now());
          setResendAt(Date.now() + seconds * 1000);
        }
      }
    } finally {
      if (current()) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }
  const startProvider = (provider: AccountOAuthProvider) =>
    void run(async (current) => {
      if (provider === "apple")
        await socialConnection!.signInWithApple(accountAppleRuntime());
      else await socialConnection!.signInWithOAuth(provider, accountOAuthRuntime());
      if (current()) onContinue();
    }, provider);
  const appleButton = useAppleAccountButton(busy, () => startProvider("apple"));
  const errorNode = error ? (
    <Text accessibilityRole="alert" style={[styles.message, { color: C.ink }]}>
      {error}
    </Text>
  ) : undefined;
  if (verified && !busy)
    return (
      <View style={styles.confirmed}>
        <Text accessibilityRole="header" style={[styles.title, { color: C.ink }]}>
          {locale === "es" ? "Ya has iniciado sesión" : "You’re signed in"}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={onContinue}
          style={[styles.continue, { backgroundColor: C.green }]}
        >
          <Text style={[styles.label, { color: C.onPrimary }]}>{copy.continue}</Text>
        </Pressable>
      </View>
    );
  return (
    <View style={styles.content}>
      {mode === "email" ? (
        <AccountEntry
          email={email}
          onChangeEmail={(value) => {
            setEmail(value);
            setError("");
          }}
          busy={busy}
          error={errorNode}
          onContinue={() =>
            void run(async (current) => {
              await socialConnection!.requestEmailCode(email);
              if (!current()) return;
              setMode("code");
              setNow(Date.now());
              setResendAt(Date.now() + 60000);
            })
          }
          onPassword={() => {
            setPassword("");
            setError("");
            setMode("password");
          }}
          onProvider={startProvider}
          appleButton={appleButton}
        />
      ) : mode === "password" ? (
        <AccountPassword
          email={email}
          password={password}
          onChangeEmail={setEmail}
          onChangePassword={setPassword}
          busy={busy}
          error={errorNode}
          onUseCode={changeEmail}
          onSignIn={() =>
            void run(async (current) => {
              try {
                await socialConnection!.signIn(email.trim(), password);
                if (current()) onContinue();
              } finally {
                if (current()) setPassword("");
              }
            })
          }
        />
      ) : (
        <>
          <AccountCode
            email={email.trim()}
            code={code}
            error={codeRejected ? error : undefined}
            onChangeCode={(value) => {
              setCode(value);
              if (codeRejected) {
                setCodeRejected(false);
                setError("");
              }
            }}
            busy={busy}
            resendSeconds={Math.max(0, Math.ceil((resendAt - now) / 1000))}
            onResend={() =>
              void run(async (current) => {
                await socialConnection!.requestEmailCode(email);
                if (current()) {
                  setCode("");
                  setNow(Date.now());
                  setResendAt(Date.now() + 60000);
                }
              })
            }
            onVerify={() =>
              void run(
                async (current) => {
                  await socialConnection!.verifyEmailCode(email, code);
                  if (current()) onContinue();
                },
                undefined,
                true,
              )
            }
          />
          {codeRejected ? null : errorNode}
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  content: { width: "100%", maxWidth: 440, alignSelf: "center", paddingTop: 12 },
  confirmed: { gap: 24, paddingTop: 48 },
  title: {
    fontFamily: systemFontFamily,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
  },
  continue: {
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  label: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
  },
  message: { fontFamily: systemFontFamily, fontSize: 15, lineHeight: 22, marginTop: 4 },
});
