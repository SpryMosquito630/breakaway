import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { Button, Page } from "../components/ui";
import { PublicPlayerIdentity } from "../components/PublicPlayerIdentity";
import { PublicPlayerProgress } from "../components/PublicPlayerProgress";
import { ProfileFollowButton } from "../components/ProfileFollowButton";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
import { leagueOpponentProfile } from "../social/leagueOpponentProfile";
import { leaguePlayerAvatarSeed } from "../social/leagueOpponentAvatar";
import { leagueOpponentProgress } from "../social/leagueOpponentProgress";
import { validFollowedOpponent } from "../social/opponentFollows";

export function LeagueOpponentProfile({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { s } = useTheme();
  const { locale } = useLocale();
  const { fontScale } = useWindowDimensions();
  const social = useSocial();
  const [now, setNow] = useState(Date.now);
  const profile = leagueOpponentProfile(social, route.params, Math.max(now, Date.now()));
  const key = `${social.connection.user?.id}:${route.params?.id}`;
  const active = useRef<string | null>(key);
  active.current = key;
  const pending = useRef<string | null>(null);
  const [action, setAction] = useState({ key, busy: false, error: false });
  useEffect(
    () => () => {
      active.current = null;
    },
    [],
  );
  const name = profile?.standing.player.name;
  const end = profile?.end;
  useEffect(() => {
    navigation.setOptions({ title: name ?? socialCopy("playerProfile", locale) });
  }, [navigation, name, locale]);
  // Expire an open profile even if the viewer stays on it through week rollover.
  useEffect(() => {
    if (!end || Date.parse(end) <= Date.now()) return;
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
  const follows = social.opponentFollows;
  const following = follows.items.some(
    (item) => item.standing.player.id === standing.player.id,
  );
  const busy = action.key === key && action.busy;
  async function toggleFollow() {
    if (pending.current || !validFollowedOpponent(profile)) return;
    pending.current = key;
    setAction({ key, busy: true, error: false });
    try {
      await follows.setFollowing(profile, !following);
      if (active.current === key) setAction({ key, busy: false, error: false });
    } catch {
      if (active.current === key) setAction({ key, busy: false, error: true });
    } finally {
      pending.current = null;
    }
  }
  return (
    <Page contentStyle={{ paddingTop: 16, paddingBottom: 24, gap: 20 }}>
      <PublicPlayerIdentity
        name={standing.player.name}
        handle=""
        avatarSeed={leaguePlayerAvatarSeed(standing.player)}
        card={progress?.playerCard}
        totalXp={progress?.totalXp}
      />
      <View style={{ flexDirection: fontScale > 1.3 ? "column" : "row", gap: 12 }}>
        {(["following", "followers"] as const).map((kind) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={`— ${socialCopy(kind, locale)}`}
            onPress={() =>
              navigation.push("PlayerConnections", {
                kind,
                playerId: standing.player.id,
                name: standing.player.name,
                cohortId: standing.player.id.split(":")[1],
                viewerId: social.connection.user?.id,
              })
            }
            style={{
              flex: 1,
              minHeight: 56,
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
            }}
          >
            <Text style={s.h2}>—</Text>
            <Text style={s.sectionLabel}>{socialCopy(kind, locale)}</Text>
          </Pressable>
        ))}
      </View>
      <ProfileFollowButton
        following={following}
        label={socialCopy(following ? "following" : "follow", locale)}
        accessibilityLabel={`${socialCopy(following ? "unfollow" : "follow", locale)} ${standing.player.name}`}
        busy={busy}
        disabled={busy || !follows.ready || !!follows.error}
        onPress={() => {
          void toggleFollow();
        }}
      />
      {(action.key === key && action.error) || follows.error ? (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {socialCopy("saveError", locale)}
        </Text>
      ) : null}
      {follows.error ? (
        <Button
          kind="secondary"
          label={socialCopy("retry", locale)}
          onPress={() => {
            void follows.retry();
          }}
        />
      ) : null}
      <PublicPlayerProgress progress={progress} />
    </Page>
  );
}
