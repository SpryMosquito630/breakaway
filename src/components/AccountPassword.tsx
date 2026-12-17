import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ReactNode as Node } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { accountEntryCopy } from "../i18n/accountEntry";
import { systemFontFamily } from "../theme/typography";

/** Ordinary password access for any existing account; email-code sign-in stays primary. */
export function AccountPassword({
  email,
  password,
  onChangeEmail,
  onChangePassword,
  onSignIn,
  onUseCode,
  busy,
  error,
}: {
  email: string;
  password: string;
  onChangeEmail(value: string): void;
  onChangePassword(value: string): void;
  onSignIn(): void;
  onUseCode(): void;
  busy: boolean;
  error?: Node;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const copy = accountEntryCopy(locale);
  const disabled =
    busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length === 0;
  return (
    <View style={styles.pane}>
      <Text accessibilityRole="header" style={[styles.title, { color: C.ink }]}>
        {copy.passwordTitle}
      </Text>
      <TextInput
        accessibilityLabel={copy.email}
        value={email}
        onChangeText={onChangeEmail}
        editable={!busy}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={254}
        placeholder={copy.email}
        placeholderTextColor={C.muted}
        style={[styles.input, { backgroundColor: C.soft, color: C.ink }]}
      />
      <TextInput
        accessibilityLabel={copy.password}
        value={password}
        onChangeText={onChangePassword}
        editable={!busy}
        secureTextEntry
        textContentType="password"
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={4096}
        returnKeyType="go"
        onSubmitEditing={() => {
          if (!disabled) onSignIn();
        }}
        placeholder={copy.password}
        placeholderTextColor={C.muted}
        style={[styles.input, { backgroundColor: C.soft, color: C.ink }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled, busy }}
        disabled={disabled}
        onPress={onSignIn}
        style={[
          styles.primary,
          { backgroundColor: C.green, opacity: disabled && !busy ? 0.45 : 1 },
        ]}
      >
        {busy ? <ActivityIndicator color={C.onPrimary} /> : null}
        <Text style={[styles.primaryText, { color: C.onPrimary }]}>
          {copy.passwordSignIn}
        </Text>
      </Pressable>
      {error}
      <Text style={[styles.note, { color: C.muted }]}>{copy.passwordNote}</Text>
      <Pressable accessibilityRole="button" onPress={onUseCode} style={styles.secondary}>
        <Text style={[styles.secondaryText, { color: C.ink }]}>
          {copy.emailCodeInstead}
        </Text>
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  pane: { width: "100%", gap: 12 },
  title: {
    fontFamily: systemFontFamily,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 12,
  },
  input: {
    minHeight: 52,
    borderRadius: 10,
    paddingHorizontal: 16,
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
  },
  primary: {
    minHeight: 48,
    borderRadius: 10,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
  },
  note: { fontFamily: systemFontFamily, fontSize: 14, lineHeight: 20 },
  secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  secondaryText: { fontFamily: systemFontFamily, fontSize: 15, lineHeight: 22 },
});
