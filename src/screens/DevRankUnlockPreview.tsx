import { useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { RankUnlock } from "../components/RankUnlock";
import { LeagueEmblem } from "../components/LeagueEmblem";
import { Button, Page, useTheme } from "../components/ui";
import { useLocale } from "../i18n/LocaleProvider";
import { leagueTierName } from "../i18n/social";
import type { LeagueTier } from "../social/leagueEmblems";
import { leagueTiers } from "../social/practiceLeague";

/** Memory-only preview: no player state, account, XP or league writes. */
export function DevRankUnlockPreview() {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const { fontScale } = useWindowDimensions();
  const focused = useIsFocused();
  const [tier, setTier] = useState<LeagueTier>("Silver");
  const [visible, setVisible] = useState(true);
  if (!__DEV__) return null;
  return (
    <Page>
      {visible && focused ? (
        <RankUnlock tier={tier} onContinue={() => setVisible(false)} />
      ) : null}
      <Text style={s.body}>
        {locale === "es"
          ? "Solo vista previa. Tu liga y XP no cambian."
          : "Preview only. Your league and XP stay the same."}
      </Text>
      <View style={styles.tiers} accessibilityRole="radiogroup">
        {leagueTiers.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="radio"
            accessibilityLabel={leagueTierName(item, locale)}
            accessibilityState={{ checked: tier === item }}
            onPress={() => setTier(item)}
            style={({ pressed }) => [
              styles.tier,
              fontScale > 1.3 && styles.largeTextTier,
              {
                backgroundColor: tier === item ? C.pitchSoft : C.bg,
                borderColor: tier === item ? C.green : C.line,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <LeagueEmblem tier={item} size={68} />
            <Text
              style={[s.small, styles.name, { color: tier === item ? C.ink : C.muted }]}
            >
              {leagueTierName(item, locale)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Button
        label={locale === "es" ? "Repetir animación" : "Replay animation"}
        icon={RotateCcw}
        onPress={() => setVisible(true)}
        kind="lime"
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  tiers: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tier: {
    flexBasis: "30%",
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 122,
    paddingHorizontal: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  largeTextTier: { flexBasis: "45%" },
  name: { textAlign: "center", alignSelf: "stretch", minWidth: 0, maxWidth: "100%" },
});
