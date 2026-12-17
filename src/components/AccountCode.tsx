import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { emailCodeLength, maskedCodeEmail, sanitizeEmailCode } from "../domain/emailCode";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { accountEntryCopy } from "../i18n/accountEntry";
import { socialCopy } from "../i18n/social";
import { useLocale } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { haptic } from "../utils/haptics";

export function AccountCode({
  email,
  code,
  error,
  onChangeCode,
  onVerify,
  onResend,
  busy,
  resendSeconds,
}: {
  email: string;
  code: string;
  error?: string;
  onChangeCode: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  busy: boolean;
  resendSeconds: number;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const copy = accountEntryCopy(locale);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useReducedMotion();
  const [shake] = useState(() => new Animated.Value(0));
  const hadError = useRef(!!error);
  useEffect(() => {
    const rejected = !!error && !hadError.current;
    hadError.current = !!error;
    shake.stopAnimation();
    shake.setValue(0);
    if (!rejected || reducedMotion) return;
    const motion = Animated.sequence(
      [
        [12, 50],
        [-12, 100],
        [8, 100],
        [-4, 100],
        [0, 50],
      ].map(([toValue, duration]) =>
        Animated.timing(shake, {
          toValue,
          duration,
          easing: Easing.bezier(0.77, 0, 0.175, 1),
          useNativeDriver: Platform.OS !== "web",
        }),
      ),
    );
    const reset = () => {
      motion.stop();
      shake.setValue(0);
    };
    const state = AppState.addEventListener("change", (value) => {
      if (value !== "active") reset();
    });
    motion.start();
    return () => {
      state.remove();
      reset();
    };
  }, [error, code, reducedMotion, shake]);
  const validCode = code.length === emailCodeLength && /^\d+$/.test(code);
  const activeDigit = Math.min(code.length, emailCodeLength - 1);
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
      <View style={styles.codeGroup}>
        <Text style={[styles.hint, { color: C.muted }]}>
          {copy.codeSentTo(maskedCodeEmail(email))}
        </Text>
        <Animated.View style={[styles.codeField, { transform: [{ translateX: shake }] }]}>
          <View
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            aria-hidden
            pointerEvents="none"
            style={styles.digits}
          >
            {Array.from({ length: emailCodeLength }, (_, index) => (
              <View
                key={index}
                style={[
                  styles.digit,
                  {
                    backgroundColor: C.soft,
                    borderColor: error
                      ? C.danger
                      : focused && index === activeDigit
                        ? C.focus
                        : C.soft,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.5}
                  style={[styles.digitText, { color: error ? C.danger : C.ink }]}
                >
                  {code[index] ?? ""}
                </Text>
              </View>
            ))}
          </View>
          <TextInput
            accessibilityLabel={copy.codeField}
            accessibilityHint={error}
            aria-invalid={!!error}
            value={code}
            onChangeText={(value) => onChangeCode(sanitizeEmailCode(value))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            // Permit spaces/hyphens in a full paste before reducing it to eight digits.
            maxLength={emailCodeLength * 3}
            editable={!busy}
            onSubmitEditing={verify}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            caretHidden
            underlineColorAndroid="transparent"
            selectionColor="transparent"
            style={[styles.nativeInput, Platform.OS === "web" && styles.webInput]}
          />
        </Animated.View>
        {error ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[styles.error, { color: C.danger }]}
          >
            {error}
          </Text>
        ) : null}
      </View>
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
        style={styles.resend}
      >
        <Text
          style={[styles.linkLabel, { color: resendSeconds > 0 ? C.muted : C.green }]}
        >
          {resendSeconds > 0 ? copy.resendIn(resendSeconds) : copy.resend}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: "100%", paddingTop: 24 },
  title: {
    fontFamily: systemFontFamily,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  codeGroup: { marginTop: 40 },
  error: {
    fontFamily: systemFontFamily,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 16,
  },
  hint: {
    fontFamily: systemFontFamily,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 16,
  },
  codeField: { position: "relative", height: 56 },
  digits: { flexDirection: "row", gap: 6, height: "100%" },
  digit: {
    flex: 1,
    minWidth: 0,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  digitText: {
    fontFamily: systemFontFamily,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  nativeInput: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "transparent",
    color: "transparent",
    fontSize: 1,
  },
  webInput: { outlineWidth: 0 },
  resend: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: {
    minHeight: 48,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 24,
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
  linkLabel: {
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "600",
    textAlign: "center",
  },
});
