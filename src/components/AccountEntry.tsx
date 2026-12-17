import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { X } from "lucide-react-native";
import Svg, { Path } from "react-native-svg";
import type { AccountOAuthProvider } from "../social/oauthCore";
import { accountEntryCopy } from "../i18n/accountEntry";
import { useLocale } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { haptic } from "../utils/haptics";

/** The first step stays independent of the configured authentication method. */
export function AccountEntry({
  email,
  onChangeEmail,
  onContinue,
  busy = false,
  error,
  onProvider,
  onPassword,
  appleButton,
}: {
  email: string;
  onChangeEmail: (value: string) => void;
  onContinue: () => void;
  busy?: boolean;
  error?: ReactNode;
  onProvider?: (provider: AccountOAuthProvider) => void;
  onPassword?: () => void;
  appleButton?: ReactNode;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const copy = accountEntryCopy(locale);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const disabled = busy || !validEmail;
  function submit() {
    if (disabled) return;
    haptic("light");
    onContinue();
  }
  return (
    <View style={styles.entry}>
      <Image
        source={require("../../assets/icon.png")}
        accessibilityLabel="Breakaway"
        style={styles.brand}
        contentFit="contain"
      />
      <Text accessibilityRole="header" style={[styles.title, { color: C.ink }]}>
        {copy.title}
      </Text>
      <View style={styles.form}>
        <View
          style={[
            styles.field,
            {
              backgroundColor: C.soft,
              borderColor: focused ? C.focus : "transparent",
            },
          ]}
        >
          <TextInput
            ref={input}
            accessibilityLabel={copy.email}
            value={email}
            onChangeText={onChangeEmail}
            placeholder={copy.email}
            placeholderTextColor={C.muted}
            selectionColor={C.green}
            cursorColor={C.green}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            maxLength={254}
            returnKeyType="go"
            onSubmitEditing={submit}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[styles.input, { color: C.ink }]}
          />
          {email.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.clearEmail}
              disabled={busy}
              accessibilityState={{ disabled: busy }}
              onPress={() => {
                onChangeEmail("");
                input.current?.focus();
              }}
              style={styles.clear}
            >
              <View style={[styles.clearDisc, { backgroundColor: C.muted }]}>
                <X size={12} color={C.soft} strokeWidth={2.5} />
              </View>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.continue}
          accessibilityState={{ disabled, busy }}
          disabled={disabled}
          onPress={submit}
          style={({ pressed }) => [
            styles.continue,
            {
              backgroundColor: C.green,
              opacity: disabled && !busy ? 0.45 : pressed ? 0.8 : 1,
            },
          ]}
        >
          {busy ? <ActivityIndicator color={C.onPrimary} /> : null}
          <Text style={[styles.continueLabel, { color: C.onPrimary }]}>
            {copy.continue}
          </Text>
        </Pressable>
        {onPassword ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onPassword}
            style={styles.passwordAlternative}
          >
            <Text style={[styles.passwordLabel, { color: C.ink }]}>
              {copy.passwordAlternative}
            </Text>
          </Pressable>
        ) : null}
        {onProvider ? (
          <>
            <Text style={[styles.or, { color: C.muted }]}>{copy.or}</Text>
            {(["google", "apple"] as const).map((provider) =>
              provider === "apple" && appleButton ? (
                <View key="apple">{appleButton}</View>
              ) : (
                <Pressable
                  key={provider}
                  accessibilityRole="button"
                  accessibilityLabel={provider === "google" ? copy.google : copy.apple}
                  accessibilityState={{ disabled: busy }}
                  disabled={busy}
                  onPress={() => {
                    haptic("light");
                    onProvider(provider);
                  }}
                  style={({ pressed }) => [
                    styles.provider,
                    { borderColor: C.line, opacity: busy ? 0.5 : pressed ? 0.8 : 1 },
                  ]}
                >
                  <ProviderMark provider={provider} color={C.ink} />
                  <Text style={[styles.providerLabel, { color: C.ink }]}>
                    {provider === "google" ? copy.google : copy.apple}
                  </Text>
                </Pressable>
              ),
            )}
          </>
        ) : null}
        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.message}>
            {error}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function ProviderMark({
  provider,
  color,
}: {
  provider: AccountOAuthProvider;
  color: string;
}) {
  return provider === "google" ? (
    <Svg width={22} height={22} viewBox="0 0 48 48">
      <Path
        fill="#4285F4"
        d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.43h11c-.48 2.4-1.9 4.43-4.06 5.8v4.83h6.58c3.85-3.55 6.09-8.77 6.09-14.14Z"
      />
      <Path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.82 13.47-4.93l-6.58-4.83c-1.83 1.23-4.16 1.97-6.89 1.97-5.3 0-9.8-3.57-11.4-8.39H5.8v4.99C9.15 39.44 16.02 44 24 44Z"
      />
      <Path
        fill="#FBBC05"
        d="M12.6 27.82a12 12 0 0 1 0-7.64v-5H5.8a20 20 0 0 0 0 17.64l6.8-5Z"
      />
      <Path
        fill="#EA4335"
        d="M24 11.8c3 0 5.68 1.03 7.8 3.05l5.83-5.83C34.09 5.72 29.5 4 24 4 16.02 4 9.15 8.56 5.8 15.18l6.8 5c1.6-4.82 6.1-8.39 11.4-8.39Z"
      />
    </Svg>
  ) : (
    <Svg width={22} height={24} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M17.05 12.54c.03 3.23 2.83 4.3 2.86 4.32-.02.08-.45 1.54-1.48 3.05-.9 1.3-1.83 2.6-3.3 2.63-1.44.03-1.91-.85-3.56-.85-1.65 0-2.17.82-3.53.88-1.42.05-2.5-1.42-3.4-2.72C2.79 17.19 1.38 12.33 3.29 9c.95-1.65 2.65-2.7 4.5-2.73 1.4-.03 2.72.94 3.57.94.84 0 2.43-1.16 4.1-.99.7.03 2.67.29 3.94 2.16-.1.06-2.35 1.37-2.33 4.16ZM14.34 4.47c.75-.91 1.26-2.17 1.12-3.43-1.08.04-2.39.72-3.16 1.63-.7.81-1.32 2.1-1.15 3.33 1.2.1 2.43-.61 3.19-1.53Z"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  passwordAlternative: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  passwordLabel: { fontFamily: systemFontFamily, fontSize: 15, lineHeight: 22 },
  entry: { width: "100%", alignItems: "center", paddingTop: 12 },
  brand: { width: 80, height: 80, borderRadius: 20, marginBottom: 32 },
  title: {
    fontFamily: systemFontFamily,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.4,
    marginBottom: 20,
  },
  form: { width: "100%", gap: 12 },
  field: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingLeft: 18,
    flexDirection: "row",
    alignItems: "center",
  },
  input: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    paddingVertical: 12,
    paddingRight: 12,
    flex: 1,
    minWidth: 0,
  },
  clear: {
    width: 48,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  clearDisc: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  continue: {
    minHeight: 48,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  continueLabel: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },
  or: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    textAlign: "center",
    marginVertical: 0,
  },
  provider: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  providerLabel: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },
  message: { marginTop: 4 },
});
