import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { useLocale } from "../i18n/LocaleProvider";
import { coachPresentation } from "../i18n/coachPresentation";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { FOX_ART } from "./mascot/foxArtwork";
import type { CoachConnectionStatus } from "../coachAi/connectionStatus";

// Frame the original ears and face, with no body or celebration layers.
const PORTRAIT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="140 62 290 290">${FOX_ART.defs}${FOX_ART.head}${FOX_ART.eyes}</svg>`;

/** A contact identity that also fits the 44-point iOS header in landscape. */
export function CoachHeader({ status = "unknown" }: { status?: CoachConnectionStatus }) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const { width, fontScale } = useWindowDimensions();
  const subtitle = coachPresentation("AI football coach", locale);
  const statusLabel =
    status === "online"
      ? coachPresentation("Online", locale)
      : status === "offline"
        ? coachPresentation("Offline", locale)
        : status === "connecting"
          ? coachPresentation("Connecting…", locale)
          : status === "signIn"
            ? coachPresentation("Sign in", locale)
            : "";
  const showStatusText = fontScale <= 1.1 && (width >= 350 || status === "online");
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={["Coach Dash", subtitle, statusLabel]
        .filter(Boolean)
        .join(", ")}
      style={[styles.identity, { width: Math.min(320, Math.max(140, width - 104)) }]}
    >
      <View
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        style={[styles.portrait, { backgroundColor: C.deep, borderColor: C.line }]}
      >
        <SvgXml xml={PORTRAIT} width={36} height={36} />
      </View>
      <View style={styles.copy}>
        <View style={styles.nameRow}>
          <Text
            accessible={false}
            numberOfLines={1}
            maxFontSizeMultiplier={1.5}
            style={[styles.name, { color: C.ink }]}
          >
            Coach Dash
          </Text>
          {statusLabel ? (
            <View
              accessible={false}
              style={[
                styles.status,
                { backgroundColor: status === "online" ? C.pitchSoft : C.soft },
              ]}
            >
              <View
                style={[
                  styles.dot,
                  { backgroundColor: status === "online" ? C.success : C.muted },
                ]}
              />
              {showStatusText ? (
                <Text
                  accessible={false}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.1}
                  style={[
                    styles.statusLabel,
                    { color: status === "online" ? C.success : C.muted },
                  ]}
                >
                  {statusLabel}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
        {fontScale <= 1.1 ? (
          <Text
            accessible={false}
            numberOfLines={1}
            style={[styles.subtitle, { color: C.muted }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { height: 44, flexDirection: "row", alignItems: "center", gap: 10 },
  portrait: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: {
    flexShrink: 1,
    fontFamily: systemFontFamily,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
  },
  subtitle: { fontFamily: systemFontFamily, fontSize: 12, lineHeight: 16 },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 18,
    paddingHorizontal: 6,
    borderRadius: 9,
  },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  statusLabel: {
    fontFamily: systemFontFamily,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "500",
  },
});
