import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Page } from "../components/ui";
import { PublicPlayerIdentity } from "../components/PublicPlayerIdentity";
import { LeagueEmblem } from "../components/LeagueEmblem";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { leagueTitle, socialCopy } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
import { leagueTierForId } from "../social/practiceLeague";
import { leagueOpponentProfile } from "../social/leagueOpponentProfile";

export function LeagueOpponentProfile({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const social = useSocial();
  const [now, setNow] = useState(Date.now);
  const profile = leagueOpponentProfile(social, route.params, Math.max(now, Date.now()));
  const name = profile?.standing.player.name;
  const end = profile?.end;
  useEffect(() => {
    navigation.setOptions({ title: name ?? socialCopy("playerProfile", locale) });
  }, [navigation, name, locale]);
  // Expire an open profile even if the viewer stays on it through week rollover.
  useEffect(() => {
    if (!end) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, Date.parse(end) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [end]);
  if (!profile)
    return (
      <Page>
        <Text style={s.body}>{socialCopy("hiddenPlayer", locale)}</Text>
      </Page>
    );
  const { standing } = profile;
  const tier = leagueTierForId(profile.tier);
  const numbers = new Intl.NumberFormat(locale);
  return (
    <Page>
      <PublicPlayerIdentity
        name={standing.player.name}
        handle=""
        avatarSeed={standing.player.avatarSeed}
        compact
      />
      {tier ? (
        <View style={styles.league}>
          <LeagueEmblem tier={tier} size={64} />
          <Text accessibilityRole="header" style={s.h2}>
            {leagueTitle(tier, locale)}
          </Text>
        </View>
      ) : null}
      <View style={styles.stats}>
        {[
          [socialCopy("rank", locale), `#${numbers.format(standing.rank)}`],
          [socialCopy("weeklyXP", locale), numbers.format(standing.xp)],
        ].map(([label, value]) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}, ${value}`}
            style={[styles.stat, { borderColor: C.line }]}
          >
            <Text style={s.h2}>{value}</Text>
            <Text style={s.small}>{label}</Text>
          </View>
        ))}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  league: { alignItems: "center", gap: 8 },
  stats: { flexDirection: "row", gap: 12 },
  stat: { flex: 1, borderTopWidth: 1, paddingTop: 16, alignItems: "center", gap: 4 },
});
