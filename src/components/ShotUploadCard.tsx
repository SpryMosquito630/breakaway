import type { ReactNode } from "react";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisCoachText } from "../i18n/analysisCoachCopy";
import { useTheme } from "../theme/ThemeProvider";
import { systemTypography } from "../theme/typography";

/** Landing presentation only; the screen owns picker and analysis state. */
export function ShotUploadCard({ children }: { children: ReactNode }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  return (
    <View style={[styles.card, { backgroundColor: C.white, borderColor: C.line }]}>
      <View
        style={[styles.artwork, { backgroundColor: C.soft }]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Image
          source={require("../../assets/analyze/shot-upload-hero-v1.png")}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessible={false}
        />
        {(["topLeft", "topRight", "bottomLeft", "bottomRight"] as const).map((corner) => (
          <View
            key={corner}
            style={[styles.corner, styles[corner], { borderColor: C.lime }]}
          />
        ))}
      </View>
      <View style={styles.content}>
        <View style={styles.intro}>
          <Text accessibilityRole="header" style={[styles.title, { color: C.ink }]}>
            {analysisCoachText("See your game clearly", locale)}
          </Text>
          <Text style={s.body}>
            {analysisCoachText("Choose a clip to get started.", locale)}
          </Text>
        </View>
        {children}
      </View>
    </View>
  );
}

export function ShotFilmingTips() {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  return (
    <View style={styles.tips}>
      {(
        [
          {
            label: "Full body",
            image: require("../../assets/analyze/full-body-tip-v1.png"),
          },
          {
            label: "Ball visible",
            image: require("../../assets/analyze/ball-visible-tip-v1.png"),
          },
          {
            label: "Side angle",
            image: require("../../assets/analyze/side-angle-tip-v1.png"),
          },
        ] as const
      ).map(({ label, image }) => (
        <View key={label} style={styles.tip}>
          <Image
            source={image}
            contentFit="contain"
            tintColor={C.muted}
            style={styles.tipImage}
            accessible={false}
          />
          <Text style={[s.small, styles.tipLabel]}>
            {analysisCoachText(label, locale)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  artwork: { width: "100%", aspectRatio: 1.6 },
  content: { padding: 16, gap: 20 },
  intro: { gap: 6 },
  title: { ...systemTypography.title, fontSize: 26, lineHeight: 32 },
  corner: { position: "absolute", width: 18, height: 18, opacity: 0.85 },
  topLeft: {
    top: 20,
    left: 20,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 4,
  },
  topRight: {
    top: 20,
    right: 20,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 4,
  },
  bottomLeft: {
    bottom: 20,
    left: 20,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 4,
  },
  bottomRight: {
    bottom: 20,
    right: 20,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 4,
  },
  tips: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 4 },
  tip: { flex: 1, minWidth: 0, alignItems: "center", gap: 8 },
  tipImage: { width: 56, height: 56 },
  tipLabel: { textAlign: "center", flexShrink: 1 },
});
