import { useEffect, useState } from "react";
import { Text } from "react-native";
import { Page } from "../components/ui";
import { PublicPlayerIdentity } from "../components/PublicPlayerIdentity";
import { PublicPlayerProgress } from "../components/PublicPlayerProgress";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
import { leagueOpponentProfile } from "../social/leagueOpponentProfile";
import { leaguePlayerAvatarSeed } from "../social/leagueOpponentAvatar";
import { leagueOpponentProgress } from "../social/leagueOpponentProgress";

export function LeagueOpponentProfile({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { s } = useTheme();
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
  const progress = leagueOpponentProgress(profile);
  return (
    <Page contentStyle={{ paddingTop: 16, paddingBottom: 24, gap: 20 }}>
      <PublicPlayerIdentity
        name={standing.player.name}
        handle=""
        avatarSeed={leaguePlayerAvatarSeed(standing.player)}
        card={progress?.playerCard}
        totalXp={progress?.totalXp}
      />
      <PublicPlayerProgress progress={progress} />
    </Page>
  );
}
