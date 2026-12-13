import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFocusEffect, usePreventRemove } from "@react-navigation/native";
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { Button, Link, Page } from "../components/ui";
import { AccountEntry } from "../components/AccountEntry";
import { AccountCode } from "../components/AccountCode";
import { accountEntryCopy } from "../i18n/accountEntry";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy, socialIssueKey, type SocialCopyKey } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
function AccountField({
  label,
  value,
  onChange,
  secure = false,
  email = false,
  code = false,
  maxLength = 254,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  secure?: boolean;
  email?: boolean;
  code?: boolean;
  maxLength?: number;
}) {
  const { C, s } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.h3}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={email ? "email-address" : code ? "number-pad" : "default"}
        textContentType={
          email ? "emailAddress" : secure ? "password" : code ? "oneTimeCode" : "none"
        }
        maxLength={maxLength}
        style={s.input}
        placeholderTextColor={C.muted}
      />
    </View>
  );
}
export function SocialAccount({ navigation }: { navigation: any }) {
  const { s } = useTheme();
  const { locale } = useLocale();
  const { connection, own, loading, network, refresh } = useSocial();
  const [mode, setMode] = useState<"email" | "code" | "reset" | "verify">("email");
  const [challengeEmail, setChallengeEmail] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const active = useRef(true);
  const generation = useRef(0);
  const busyRef = useRef(false);
  const owner = useRef(connection.user?.id);
  owner.current = connection.user?.id;
  const copy = accountEntryCopy(locale);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SocialCopyKey | null>(null);
  const [notice, setNotice] = useState<
    "resetSent" | "verificationSent" | "profileSaved" | null
  >(null);
  const [resetRequested, setResetRequested] = useState(false);
  useEffect(() => {
    setName(own?.name ?? "");
    setHandle(own?.handle ?? "");
  }, [own?.id, own?.name, own?.handle]);
  useLayoutEffect(() => {
    navigation.setOptions?.({
      title: connection.user ? socialCopy("playerAccount", locale) : "",
    });
  }, [navigation, connection.user?.id, locale]);
  useEffect(() => {
    generation.current++;
    busyRef.current = false;
    setBusy(false);
    setMode("email");
    setChallengeEmail("");
    if (!connection.user) setEmail("");
    setResetRequested(false);
    setCode("");
    setPassword("");
    setNotice(null);
    setError(null);
  }, [connection.user?.id, connection.eligible]);
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      return () => {
        active.current = false;
        generation.current++;
        busyRef.current = false;
        network.cancelEmailCode();
        setBusy(false);
        setCode("");
        setChallengeEmail("");
        setMode("email");
      };
    }, [network]),
  );
  useEffect(() => {
    if (mode !== "code" || resendAt <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [mode, resendAt]);
  function changeEmail() {
    if (network.cancelEmailCode() === "accepted") return;
    generation.current++;
    busyRef.current = false;
    setBusy(false);
    setCode("");
    setPassword("");
    setChallengeEmail("");
    setNotice(null);
    setError(null);
    setMode("email");
  }
  usePreventRemove(!connection.user && mode !== "email", changeEmail);
  async function run(
    action: (current: () => boolean) => Promise<unknown>,
    success?: "resetSent" | "verificationSent" | "profileSaved",
  ) {
    if (busyRef.current) return;
    const captured = generation.current;
    const capturedOwner = owner.current;
    const current = () =>
      active.current &&
      captured === generation.current &&
      capturedOwner === owner.current;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action(current);
      if (current() && success) setNotice(success);
    } catch (failure) {
      if (current()) {
        setError(socialIssueKey(failure));
        const wait = (failure as { retryAfterSeconds?: unknown })?.retryAfterSeconds;
        if (typeof wait === "number" && Number.isFinite(wait) && wait > 0) {
          setNow(Date.now());
          setResendAt(Date.now() + wait * 1000);
        }
      }
    } finally {
      if (current()) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }
  function requestCode(resend = false) {
    const address = (resend ? challengeEmail : email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return;
    void run(async (current) => {
      await network.requestEmailCode(address);
      if (!current()) return;
      setChallengeEmail(address);
      setCode("");
      setNow(Date.now());
      setResendAt(Date.now() + 60_000);
      setMode("code");
    });
  }
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const validAlias =
    name.trim().length >= 1 &&
    name.trim().length <= 32 &&
    /^[a-z0-9_]{3,24}$/.test(handle.trim());
  const validCode = /^\d{6,10}$/.test(code.trim());
  const unavailable = !connection.configured || !connection.eligible;
  return (
    <KeyboardAvoidingView
      style={s.page}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={100}
    >
      <Page
        contentStyle={
          !connection.user && !unavailable
            ? {
                width: "100%",
                maxWidth: 480,
                alignSelf: "center",
                paddingHorizontal: 28,
                gap: 16,
              }
            : undefined
        }
      >
        {!connection.eligible ? null : unavailable ? (
          <Text style={s.body}>{socialCopy("sharedUnavailable", locale)}</Text>
        ) : connection.user ? (
          <>
            <Text style={s.body}>{connection.user.email}</Text>
            {connection.sessionPersistenceIssue ? (
              <Text accessibilityLiveRegion="polite" style={s.small}>
                {copy.sessionNotSaved}
              </Text>
            ) : null}
            <Text style={s.small}>{socialCopy("accountPrivate", locale)}</Text>
            {!connection.user.verified ? (
              <>
                <Text accessibilityRole="header" style={s.h2}>
                  {socialCopy("verifyEmail", locale)}
                </Text>
                <Button
                  label={socialCopy("resendVerification", locale)}
                  kind="secondary"
                  disabled={busy}
                  onPress={() => {
                    void run(() => network.resendVerification(), "verificationSent");
                  }}
                />
                <AccountField
                  label={socialCopy("emailCode", locale)}
                  value={code}
                  onChange={setCode}
                  code
                  maxLength={10}
                />
                <Button
                  label={socialCopy("verifyCode", locale)}
                  disabled={busy || !validCode}
                  onPress={() => {
                    void run(async () => {
                      await network.verifyEmail(connection.user!.email, code.trim());
                      await connection.refresh();
                      refresh();
                    });
                  }}
                />
                <Button
                  label={socialCopy("signInAgain", locale)}
                  kind="secondary"
                  disabled={busy}
                  onPress={() => {
                    void run(async () => {
                      await network.signOut();
                      setMode("email");
                    });
                  }}
                />
              </>
            ) : (
              <>
                <Text accessibilityRole="header" style={s.h2}>
                  {socialCopy(own?.listed ? "updatePublic" : "joinLeague", locale)}
                </Text>
                <Text style={s.body}>{socialCopy("joinBody", locale)}</Text>
                <AccountField
                  label={socialCopy("publicAlias", locale)}
                  value={name}
                  onChange={setName}
                  maxLength={32}
                />
                <Text style={s.small}>{socialCopy("aliasHint", locale)}</Text>
                <AccountField
                  label={socialCopy("handle", locale)}
                  value={handle}
                  onChange={(value) => setHandle(value.toLowerCase())}
                  maxLength={24}
                />
                <Text style={s.small}>{socialCopy("handleHint", locale)}</Text>
                <Button
                  label={socialCopy(own?.listed ? "updatePublic" : "joinLeague", locale)}
                  disabled={busy || loading || !validAlias}
                  onPress={() => {
                    void run(async () => {
                      await network.savePublicProfile({
                        name: name.trim(),
                        handle: handle.trim(),
                        listed: true,
                      });
                      refresh();
                    }, "profileSaved");
                  }}
                />
                {own?.listed ? (
                  <Button
                    label={socialCopy("hideProfile", locale)}
                    kind="secondary"
                    disabled={busy}
                    onPress={() => {
                      void run(async () => {
                        await network.savePublicProfile({
                          name: own.name,
                          handle: own.handle,
                          listed: false,
                        });
                        refresh();
                      }, "profileSaved");
                    }}
                  />
                ) : own ? (
                  <Text style={s.small}>{socialCopy("hiddenProfile", locale)}</Text>
                ) : null}
                <Button
                  label={socialCopy("blockedPlayers", locale)}
                  kind="secondary"
                  onPress={() => navigation.navigate("BlockedPlayers")}
                />
                <Button
                  label={socialCopy("league", locale)}
                  kind="secondary"
                  onPress={() => navigation.navigate("Main", { screen: "League" })}
                />
              </>
            )}
            <Link
              label={socialCopy("signOut", locale)}
              onPress={() => {
                void run(async () => {
                  await network.signOut();
                  setPassword("");
                  setCode("");
                  refresh();
                });
              }}
            />
          </>
        ) : mode === "email" ? (
          <AccountEntry
            email={email}
            onChangeEmail={(value) => {
              setEmail(value);
              setError(null);
            }}
            onContinue={() => requestCode()}
            busy={busy}
          />
        ) : mode === "code" ? (
          <AccountCode
            email={challengeEmail}
            code={code}
            onChangeCode={setCode}
            busy={busy}
            resendSeconds={Math.max(0, Math.ceil((resendAt - now) / 1000))}
            onVerify={() => {
              if (!validCode || !challengeEmail) return;
              void run(async (current) => {
                await network.verifyEmailCode(challengeEmail, code.trim());
                if (!current()) return;
                setCode("");
                refresh();
              });
            }}
            onResend={() => requestCode(true)}
            onChangeEmail={changeEmail}
            onRecovery={() => {
              if (network.cancelEmailCode() === "accepted") return;
              generation.current++;
              setChallengeEmail("");
              setCode("");
              setError(null);
              setMode("reset");
            }}
          />
        ) : (
          <>
            <Text accessibilityRole="header" style={s.h2}>
              {socialCopy(mode === "verify" ? "verifyCode" : "forgotPassword", locale)}
            </Text>
            <AccountField
              label={socialCopy("email", locale)}
              value={email}
              onChange={setEmail}
              email
            />
            {mode === "verify" ? (
              <>
                <Text style={s.body}>{socialCopy("verifyEmail", locale)}</Text>
                <AccountField
                  label={socialCopy("emailCode", locale)}
                  value={code}
                  onChange={setCode}
                  code
                  maxLength={10}
                />
                <Button
                  label={socialCopy("verifyCode", locale)}
                  disabled={busy || !validEmail || !validCode}
                  onPress={() => {
                    void run(async (current) => {
                      await network.verifyEmail(email.trim(), code.trim());
                      if (!current()) return;
                      await connection.refresh();
                      if (!current()) return;
                      setCode("");
                      refresh();
                    });
                  }}
                />
                <Button
                  label={socialCopy("resendVerification", locale)}
                  kind="secondary"
                  disabled={busy || !validEmail}
                  onPress={() => {
                    void run(
                      () => network.resendVerification(email.trim()),
                      "verificationSent",
                    );
                  }}
                />
              </>
            ) : (
              <>
                <Button
                  label={socialCopy("sendResetCode", locale)}
                  disabled={busy || !validEmail}
                  onPress={() => {
                    void run(async (current) => {
                      await network.resetPassword(email.trim());
                      if (current()) setResetRequested(true);
                    }, "resetSent");
                  }}
                />
                {resetRequested ? (
                  <>
                    <AccountField
                      label={socialCopy("emailCode", locale)}
                      value={code}
                      onChange={setCode}
                      code
                      maxLength={10}
                    />
                    <AccountField
                      label={socialCopy("newPassword", locale)}
                      value={password}
                      onChange={setPassword}
                      secure
                    />
                    <Text style={s.small}>{socialCopy("passwordHint", locale)}</Text>
                    <Button
                      label={socialCopy("savePassword", locale)}
                      disabled={busy || !validEmail || !validCode || password.length < 8}
                      onPress={() => {
                        void run(async (current) => {
                          await network.recoverPassword(
                            email.trim(),
                            code.trim(),
                            password,
                          );
                          if (!current()) return;
                          setPassword("");
                          setCode("");
                          setMode("email");
                          refresh();
                        });
                      }}
                    />
                  </>
                ) : null}
                <Link
                  label={socialCopy("continueVerification", locale)}
                  onPress={() => {
                    setCode("");
                    setPassword("");
                    setError(null);
                    setMode("verify");
                  }}
                />
              </>
            )}
            <Link label={copy.backToEmail} onPress={changeEmail} />
          </>
        )}
        {busy && (connection.user || mode === "reset" || mode === "verify") ? (
          <Text accessibilityLiveRegion="polite" style={s.small}>
            {socialCopy("loading", locale)}
          </Text>
        ) : null}
        {error || connection.error ? (
          <Text accessibilityLiveRegion="polite" style={s.body}>
            {socialCopy(error ?? socialIssueKey(connection.error), locale)}
          </Text>
        ) : null}
        {notice ? (
          <Text accessibilityLiveRegion="polite" style={s.body}>
            {socialCopy(notice, locale)}
          </Text>
        ) : null}
      </Page>
    </KeyboardAvoidingView>
  );
}
