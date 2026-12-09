import { ArrowDown, ArrowUp } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useTheme } from "../theme/ThemeProvider";

/** Render only at a boundary supplied by the player's actual weekly league. */
export function LeagueZoneDivider({
  zone,
  description,
}: {
  zone: "promotion" | "demotion";
  description?: string;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const title = socialCopy(
    zone === "promotion" ? "promotionZone" : "demotionZone",
    locale,
  );
  const color = zone === "promotion" ? C.green : C.danger;
  const Arrow = zone === "promotion" ? ArrowUp : ArrowDown;
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={description ? `${title}. ${description}` : title}
      style={styles.divider}
    >
      <View style={[styles.rule, { backgroundColor: color }]} />
      <View style={styles.label}>
        <Arrow size={16} color={color} />
        <Text style={[s.small, styles.title, { color }]}>{title}</Text>
        <Arrow size={16} color={color} />
      </View>
      <View style={[styles.rule, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  rule: { flex: 1, minWidth: 12, height: 1, opacity: 0.35 },
  label: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
  },
  title: {
    flexShrink: 1,
    textAlign: "center",
    textTransform: "uppercase",
    fontFamily: "Archivo_600SemiBold",
  },
});
