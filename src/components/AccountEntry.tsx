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
}: {
  email: string;
  onChangeEmail: (value: string) => void;
  onContinue: () => void;
  busy?: boolean;
  error?: ReactNode;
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
        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.message}>
            {error}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  message: { marginTop: 4 },
});
