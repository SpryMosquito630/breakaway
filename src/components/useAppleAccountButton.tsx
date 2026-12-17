import { useEffect, useState } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import Constants from "expo-constants";
import * as AppleAuthentication from "expo-apple-authentication";
import { appleNeedsInstalledApp } from "../social/nativeAppleCore";
import { useTheme } from "../theme/ThemeProvider";

/** Use Apple's localized system button on supported installed iPhones. */
export function useAppleAccountButton(busy: boolean, onPress: () => void) {
  const { isDark } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (appleNeedsInstalledApp(Platform.OS, Constants.executionEnvironment)) return;
    let current = true;
    void AppleAuthentication.isAvailableAsync()
      .then((value) => {
        if (current) setAvailable(value);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  if (!available) return undefined;
  return (
    <View pointerEvents={busy ? "none" : "auto"} style={{ opacity: busy ? 0.5 : 1 }}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={
          isDark
            ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
            : AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE
        }
        cornerRadius={10}
        style={{ width: "100%", height: Math.max(48, 48 * fontScale) }}
        accessibilityState={{ disabled: busy, busy }}
        onPress={() => {
          if (!busy) onPress();
        }}
      />
    </View>
  );
}
