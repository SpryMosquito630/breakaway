import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { Button, Link, Page } from "../components/ui";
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
  const [mode, setMode] = useState<"signIn" | "signUp" | "reset" | "verify">("signIn");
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
  useEffect(() => {
    if (!connection.user) {
      setEmail("");
      setResetRequested(false);
    }
    setCode("");
    setPassword("");
    setNotice(null);
    setError(null);
  }, [connection.user?.id]);
  async function run(
    action: () => Promise<unknown>,
    success?: "resetSent" | "verificationSent" | "profileSaved",
  ) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (success) setNotice(success);
    } catch (failure) {
      setError(socialIssueKey(failure));
    } finally {
      setBusy(false);
    }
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
      <Page>
        {!connection.eligible ? null : unavailable ? (
          <Text style={s.body}>{socialCopy("sharedUnavailable", locale)}</Text>
        ) : connection.user ? (
          <>
            <Text style={s.body}>{connection.user.email}</Text>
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
                      setMode("signIn");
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
        ) : (
          <>
            <Text accessibilityRole="header" style={s.h2}>
              {socialCopy(
                mode === "reset"
                  ? "forgotPassword"
                  : mode === "verify"
                    ? "verifyCode"
                    : mode,
                locale,
              )}
            </Text>
            <Text style={s.small}>{socialCopy("accountPrivate", locale)}</Text>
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
                    void run(async () => {
                      await network.verifyEmail(email.trim(), code.trim());
                      await connection.refresh();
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
                <Link
                  label={socialCopy("signIn", locale)}
                  onPress={() => {
                    setMode("signIn");
                    setError(null);
                  }}
                />
              </>
            ) : mode !== "reset" ? (
              <>
                <AccountField
                  label={socialCopy("password", locale)}
                  value={password}
                  onChange={setPassword}
                  secure
                />
                {mode === "signUp" ? (
                  <Text style={s.small}>{socialCopy("passwordHint", locale)}</Text>
                ) : null}
                <Button
                  label={socialCopy(mode, locale)}
                  disabled={
                    busy ||
                    !validEmail ||
                    (mode === "signUp" ? password.length < 8 : !password)
                  }
                  onPress={() => {
                    void run(async () => {
                      if (mode === "signUp") await network.signUp(email.trim(), password);
                      else await network.signIn(email.trim(), password);
                      setPassword("");
                      refresh();
                    });
                  }}
                />
                <Button
                  label={socialCopy(mode === "signIn" ? "signUp" : "signIn", locale)}
                  kind="secondary"
                  disabled={busy}
                  onPress={() => {
                    setMode(mode === "signIn" ? "signUp" : "signIn");
                    setPassword("");
                    setError(null);
                  }}
                />
                <Link
                  label={socialCopy("continueVerification", locale)}
                  onPress={() => {
                    setMode("verify");
                    setPassword("");
                    setCode("");
                    setError(null);
                  }}
                />
                <Link
                  label={socialCopy("forgotPassword", locale)}
                  onPress={() => {
                    setMode("reset");
                    setPassword("");
                    setError(null);
                  }}
                />
              </>
            ) : (
              <>
                <Button
                  label={socialCopy("sendResetCode", locale)}
                  disabled={busy || !validEmail}
                  onPress={() => {
                    void run(async () => {
                      await network.resetPassword(email.trim());
                      setResetRequested(true);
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
                        void run(async () => {
                          await network.recoverPassword(
                            email.trim(),
                            code.trim(),
                            password,
                          );
                          setPassword("");
                          setCode("");
                          setMode("signIn");
                          refresh();
                        });
                      }}
                    />
                  </>
                ) : null}
                <Link
                  label={socialCopy("signIn", locale)}
                  onPress={() => setMode("signIn")}
                />
              </>
            )}
          </>
        )}
        {busy ? (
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
