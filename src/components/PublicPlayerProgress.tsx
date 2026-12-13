import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useState } from "react";
import { Flame, Medal, Shield, Zap } from "lucide-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy, leagueTierName } from "../i18n/social";
import { trackCopy, trackTitle } from "../i18n/achievementTracks";
import { leagueTierForId } from "../social/practiceLeague";
import { publicEarnedTracks } from "../social/publicProfilePresentation";
import type { SharedPlayerProgress } from "../social/networkTypes";
import { AchievementIcon, overviewStyles } from "./ProfileSocial";
import { LeagueEmblem } from "./LeagueEmblem";

/** Display only: supplied target progress never reads the viewer's local training. */
export function PublicPlayerProgress({
  progress,
}: {
  progress: SharedPlayerProgress | null;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const { width, fontScale } = useWindowDimensions();
  const [trophyWidth, setTrophyWidth] = useState(0);
  const artworkSize = trophyWidth ? Math.min(72, (trophyWidth - 24) / 4) : 56;
  const numbers = new Intl.NumberFormat(locale);
  const value = (number: number | null | undefined) =>
    number == null ? "—" : numbers.format(number);
  const tier =
    progress?.currentLeagueTier == null
      ? undefined
      : leagueTierForId(progress.currentLeagueTier);
  const earned = publicEarnedTracks(progress?.earnedAchievements);
  const overview = [
    {
      key: "xp",
      Icon: Zap,
      value: value(progress?.totalXp),
      label: socialCopy("totalXP", locale),
    },
    {
      key: "streak",
      Icon: Flame,
      value: value(progress?.currentStreak),
      label: socialCopy("currentStreak", locale),
    },
    {
      key: "league",
      Icon: Shield,
      value: tier ? leagueTierName(tier, locale) : "—",
      label: socialCopy("league", locale),
    },
    {
      key: "podiums",
      Icon: Medal,
      value: value(progress?.topThreeFinishes),
      label: socialCopy("topThreeFinishes", locale),
    },
  ];
  return (
    <>
      <View style={overviewStyles.section}>
        <View style={overviewStyles.grid}>
          {overview.map(({ key, Icon, value: display, label }) => (
            <View
              key={key}
              accessible
              accessibilityLabel={`${label}, ${display}`}
              style={[
                overviewStyles.stat,
                { borderColor: C.line },
                fontScale > 1.3 && overviewStyles.expandedStat,
                width <= 340 && overviewStyles.compactStat,
              ]}
            >
              {key === "league" && tier ? (
                <LeagueEmblem tier={tier} size={36} />
              ) : (
                <Icon
                  size={24}
                  color={
                    key === "streak"
                      ? progress?.currentStreak
                        ? C.flare
                        : C.muted
                      : C.green
                  }
                />
              )}
              <View
                style={[overviewStyles.copy, width <= 340 && overviewStyles.compactCopy]}
              >
                <Text
                  style={[
                    s.h2,
                    overviewStyles.value,
                    key === "streak" && {
                      color: progress?.currentStreak ? C.flare : C.muted,
                    },
                  ]}
                >
                  {display}
                </Text>
                <Text style={s.small}>{label}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
      {earned?.length ? (
        <View style={styles.achievements}>
          <View style={[s.row, { gap: 12 }]}>
            <Text accessibilityRole="header" style={[s.h2, { flex: 1 }]}>
              {socialCopy("trophyCase", locale)}
            </Text>
            {earned ? <Text style={s.small}>{numbers.format(earned.length)}</Text> : null}
          </View>
          <View
            onLayout={(event) => setTrophyWidth(event.nativeEvent.layout.width)}
            style={styles.grid}
          >
            {earned.map(({ definition, level }) => {
              const oneTime = definition.targets.length === 1;
              const levelLabel = oneTime
                ? trackCopy("unlocked", locale)
                : `${locale === "es" ? "Nivel" : "Level"} ${level}`;
              return (
                <View
                  key={definition.id}
                  accessible
                  accessibilityLabel={`${trackTitle(definition, locale)}, ${levelLabel}`}
                  style={styles.badge}
                >
                  <AchievementIcon
                    item={{ id: definition.id, level, oneTime }}
                    size={artworkSize}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  achievements: { gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
  badge: { width: "25%", paddingHorizontal: 3, alignItems: "center" },
});
