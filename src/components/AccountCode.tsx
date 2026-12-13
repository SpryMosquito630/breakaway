import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { accountEntryCopy } from "../i18n/accountEntry";
import { socialCopy } from "../i18n/social";
import { useLocale } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { haptic } from "../utils/haptics";

export function AccountCode({
  email,
  code,
  onChangeCode,
  onVerify,
  onResend,
  onChangeEmail,
  onRecovery,
  busy,
  resendSeconds,
}: {
  email: string;
  code: string;
  onChangeCode: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  onChangeEmail: () => void;
  onRecovery: () => void;
  busy: boolean;
  resendSeconds: number;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const copy = accountEntryCopy(locale);
  const validCode = /^\d{6,10}$/.test(code.trim());
  function verify() {
    if (busy || !validCode) return;
    haptic("light");
    onVerify();
  }
  return (
    <View style={styles.content}>
      <Text accessibilityRole="header" style={[styles.title, { color: C.ink }]}>
        {copy.codeTitle}
      </Text>
      <Text style={[styles.email, { color: C.ink }]}>{email}</Text>
      <Text style={[styles.hint, { color: C.muted }]}>{copy.codeRequest}</Text>
      <TextInput
        accessibilityLabel={socialCopy("emailCode", locale)}
        placeholder={socialCopy("emailCode", locale)}
        placeholderTextColor={C.muted}
        value={code}
        onChangeText={(value) => onChangeCode(value.replace(/\D/g, "").slice(0, 10))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={10}
        editable={!busy}
        returnKeyType="done"
        onSubmitEditing={verify}
        selectionColor={C.green}
        cursorColor={C.green}
        style={[styles.input, { backgroundColor: C.soft, color: C.ink }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || !validCode, busy }}
        disabled={busy || !validCode}
        onPress={verify}
        style={({ pressed }) => [
          styles.primary,
          {
            backgroundColor: C.green,
            opacity: !validCode && !busy ? 0.45 : pressed ? 0.8 : 1,
          },
        ]}
      >
        {busy ? <ActivityIndicator color={C.onPrimary} /> : null}
        <Text style={[styles.primaryLabel, { color: C.onPrimary }]}>
          {busy ? copy.checking : socialCopy("verifyCode", locale)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || resendSeconds > 0 }}
        disabled={busy || resendSeconds > 0}
        onPress={onResend}
        style={styles.link}
      >
        <Text
          style={[styles.linkLabel, { color: resendSeconds > 0 ? C.muted : C.green }]}
        >
          {resendSeconds > 0 ? copy.resendIn(resendSeconds) : copy.resend}
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onChangeEmail} style={styles.link}>
        <Text style={[styles.linkLabel, { color: C.green }]}>{copy.backToEmail}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        accessibilityState={{ disabled: busy }}
        onPress={onRecovery}
        style={styles.link}
      >
        <Text style={[styles.linkLabel, { color: C.muted }]}>{copy.recovery}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: "100%", paddingTop: 32, gap: 12 },
  title: {
    fontFamily: systemFontFamily,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  email: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    textAlign: "center",
    marginTop: 4,
  },
  hint: {
    fontFamily: systemFontFamily,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 8,
  },
  input: {
    fontFamily: systemFontFamily,
    fontSize: 22,
    lineHeight: 28,
    minHeight: 52,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
    letterSpacing: 3,
  },
  primary: {
    minHeight: 48,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  primaryLabel: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },
  link: {
    minHeight: 48,
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  linkLabel: {
    fontFamily: systemFontFamily,
    fontSize: 15,
    lineHeight: 24,
    textAlign: "center",
  },
});
