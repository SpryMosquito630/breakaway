import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useTheme } from "../theme/ThemeProvider";
import { systemTypography } from "../theme/typography";

/** Render only at a boundary supplied by the player's actual weekly league. */
export function LeagueZoneDivider({
  zone,
  description,
}: {
  zone: "promotion" | "demotion";
  description?: string;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const title = socialCopy(
    zone === "promotion" ? "promotionZone" : "demotionZone",
    locale,
  );
  const color = zone === "promotion" ? C.green : C.danger;
  const arrow = () => (
    <Svg
      width={18}
      height={18}
      viewBox="0 0 20 20"
      accessible={false}
      focusable={false}
      style={styles.arrow}
    >
      <Path
        d="M9 1.7a1.4 1.4 0 0 1 2 0l6.3 6.4a1.35 1.35 0 0 1-.96 2.3H13V17a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 7 17v-6.6H3.66a1.35 1.35 0 0 1-.96-2.3L9 1.7Z"
        fill={color}
        transform={zone === "demotion" ? "rotate(180 10 10)" : undefined}
      />
    </Svg>
  );
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={description ? `${title}. ${description}` : title}
      style={styles.divider}
    >
      {arrow()}
      <Text style={[styles.title, { color }]}>{title}</Text>
      {arrow()}
    </View>
  );
}

const styles = StyleSheet.create({
  divider: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  arrow: { flexShrink: 0 },
  title: {
    ...systemTypography.sectionLabel,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    letterSpacing: 0.6,
    flexShrink: 1,
    textAlign: "center",
  },
});
