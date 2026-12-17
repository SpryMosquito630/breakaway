import { useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Button, Page } from "../components/ui";
import { SocialAvatar } from "../components/SocialAvatar";
import { ProfileFollowButton } from "../components/ProfileFollowButton";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
import type { PublicPlayer, LeagueComputer } from "../social/networkTypes";
import { opponentConnection } from "../social/opponentFollows";
import { leagueOpponentProfile } from "../social/leagueOpponentProfile";
import {
  achievementActionToken,
  recordAchievementAction,
} from "../social/lifetimeStores";
export function PlayerConnections({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const social = useSocial();
  const focused = useIsFocused();
  const kind = route.params?.kind === "following" ? "following" : "followers";
  const id = route.params?.playerId ?? social.connection.user?.id;
  const isOpponent = typeof id === "string" && id.startsWith("league-computer:");
  const opponent = isOpponent
    ? leagueOpponentProfile(social, {
        id,
        cohortId: route.params?.cohortId,
        viewerId: route.params?.viewerId,
      })
    : null;
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{
    key: string;
    items: PublicPlayer[];
    cursor: string | null;
    loading: boolean;
    error: boolean;
  }>({ key: "", items: [], cursor: null, loading: false, error: false });
  const allowed =
    social.connection.configured &&
    social.connection.eligible &&
    social.connection.user?.verified;
  const key = `${social.connection.user?.id}:${id}:${kind}`;
  const active = useRef<string | null>(key);
  active.current = allowed ? key : null;
  const pending = useRef(false);
  const [action, setAction] = useState<{
    key: string;
    busyId: string | null;
    error: boolean;
  }>({ key, busyId: null, error: false });
  const [awardRetry, setAwardRetry] = useState<{
    key: string;
    id: string;
    token: number;
  } | null>(null);
  async function saveConnectionAchievement(playerId: string, token: number) {
    if (token !== achievementActionToken()) {
      if (active.current === key) setAwardRetry(null);
      return;
    }
    try {
      const ok = await recordAchievementAction(
        { type: "first-connection", id: playerId, followed: true, realPlayer: true },
        token,
      );
      if (active.current === key)
        setAwardRetry(
          ok || token !== achievementActionToken() ? null : { key, id: playerId, token },
        );
    } catch {
      if (active.current === key && token === achievementActionToken())
        setAwardRetry({ key, id: playerId, token });
    }
  }
  useEffect(
    () => () => {
      active.current = null;
    },
    [],
  );
  async function toggleFollow(player: PublicPlayer | LeagueComputer) {
    if (!allowed || pending.current || player.id === social.connection.user?.id) return;
    const saved =
      player.kind === "computer"
        ? social.opponentFollows.items.find(
            (item) => item.standing.player.id === player.id,
          )
        : null;
    if (
      player.kind === "computer" &&
      (!saved || !social.opponentFollows.ready || social.opponentFollows.error)
    )
      return;
    pending.current = true;
    setAction({ key, busyId: player.id, error: false });
    try {
      if (saved) {
        await social.opponentFollows.setFollowing(saved, !player.isFollowing);
      } else {
        const token = achievementActionToken();
        const updated = await social.network.setFollowing(player.id, !player.isFollowing);
        if (active.current !== key) return;
        setState((previous) =>
          previous.key !== key
            ? previous
            : {
                ...previous,
                items: previous.items.flatMap((item) =>
                  item.id === player.id ? (updated ? [updated] : []) : [item],
                ),
              },
        );
        social.refresh();
        if (!player.isFollowing && updated?.isFollowing && updated.id === player.id)
          await saveConnectionAchievement(updated.id, token);
      }
      if (active.current === key) setAction({ key, busyId: null, error: false });
    } catch {
      if (active.current === key) setAction({ key, busyId: null, error: true });
    } finally {
      pending.current = false;
      if (active.current !== null)
        setAction((previous) =>
          previous.key === key ? { ...previous, busyId: null } : previous,
        );
    }
  }
  async function load(cursor: string | null = null) {
    if (!allowed || !id || isOpponent) return;
    setState((previous) => ({
      key,
      items: cursor && previous.key === key ? previous.items : [],
      cursor,
      loading: true,
      error: false,
    }));
    try {
      const result = await (kind === "following"
        ? social.network.getFollowing(id, cursor)
        : social.network.getFollowers(id, cursor));
      setState((previous) =>
        previous.key !== key
          ? previous
          : {
              key,
              items: cursor
                ? [
                    ...previous.items,
                    ...result.items.filter(
                      (item) => !previous.items.some((old) => old.id === item.id),
                    ),
                  ]
                : result.items,
              cursor: result.nextCursor,
              loading: false,
              error: false,
            },
      );
    } catch {
      setState((previous) =>
        previous.key !== key ? previous : { ...previous, loading: false, error: true },
      );
    }
  }
  useEffect(() => {
    if (focused && allowed) void load();
    return () => {};
  }, [focused, allowed, key, version]);
  const savedOpponents =
    allowed && kind === "following" && id === social.connection.user?.id
      ? social.opponentFollows.items.map(opponentConnection)
      : [];
  const items: (PublicPlayer | LeagueComputer)[] = isOpponent
    ? opponent &&
      kind === "followers" &&
      social.opponentFollows.ready &&
      !social.opponentFollows.error &&
      social.own &&
      social.own?.id === social.connection.user?.id &&
      social.opponentFollows.items.some((item) => item.standing.player.id === id)
      ? [social.own]
      : []
    : state.key === key
      ? [...savedOpponents, ...state.items]
      : savedOpponents;
  return (
    <Page contentStyle={{ paddingTop: 16, paddingHorizontal: 18, gap: 0 }}>
      <View
        style={{
          borderWidth: 2,
          borderColor: C.lineStrong,
          borderRadius: 16,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            borderBottomWidth: 1,
            borderColor: C.lineStrong,
          }}
        >
          {(["following", "followers"] as const).map((tab) => (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{
                selected: tab === kind,
              }}
              onPress={() => navigation.setParams({ kind: tab })}
              style={{
                flex: 1,
                minHeight: 64,
                paddingHorizontal: 8,
                paddingVertical: 18,
                alignItems: "center",
                justifyContent: "center",
                borderBottomWidth: 4,
                borderColor: tab === kind ? C.green : "transparent",
              }}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                maxFontSizeMultiplier={1.1}
                style={[
                  s.h3,
                  {
                    color: tab === kind ? C.green : C.ink,
                    fontWeight: "800",
                    letterSpacing: 1.1,
                    textTransform: "uppercase",
                    textAlign: "center",
                  },
                ]}
              >
                {socialCopy(tab, locale)}
              </Text>
            </Pressable>
          ))}
        </View>
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical:
              isOpponent ||
              !allowed ||
              state.loading ||
              state.error ||
              !items.length ||
              (action.key === key && action.error) ||
              awardRetry?.key === key
                ? 16
                : 0,
            gap: 12,
          }}
        >
          {!allowed && social.connection.eligible ? (
            <>
              <Text style={s.body}>
                {socialCopy(
                  !social.connection.configured ? "sharedUnavailable" : "connectPlayers",
                  locale,
                )}
              </Text>
              {social.connection.eligible ? (
                <Button
                  label={socialCopy("playerAccount", locale)}
                  onPress={() => navigation.navigate("SocialAccount")}
                />
              ) : null}
            </>
          ) : null}
          {allowed &&
          (isOpponent ? !!opponent && !social.opponentFollows.ready : state.loading) ? (
            <ActivityIndicator
              accessibilityLabel={socialCopy("loading", locale)}
              color={C.green}
            />
          ) : null}
          {allowed && !isOpponent && state.error ? (
            <>
              <Text style={s.body}>{socialCopy("loadError", locale)}</Text>
              <Button
                label={socialCopy("retry", locale)}
                onPress={() => setVersion((value) => value + 1)}
              />
            </>
          ) : null}
          {allowed && isOpponent ? (
            <>
              <Text style={s.small}>
                {socialCopy(
                  !opponent
                    ? "hiddenPlayer"
                    : kind === "following"
                      ? "playerFollowingUnavailable"
                      : "onlyYourFollowShown",
                  locale,
                )}
              </Text>
              {opponent &&
              social.opponentFollows.ready &&
              !social.opponentFollows.error &&
              !items.length ? (
                <Text style={s.h2}>
                  {socialCopy(
                    kind === "followers" ? "noPlayerFollowers" : "noPlayerFollowing",
                    locale,
                  )}
                </Text>
              ) : null}
              {opponent && social.opponentFollows.error ? (
                <Button
                  label={socialCopy("retry", locale)}
                  kind="secondary"
                  onPress={() => {
                    void social.opponentFollows.retry();
                  }}
                />
              ) : null}
            </>
          ) : null}
          {allowed &&
          id === social.connection.user?.id &&
          kind === "following" &&
          social.opponentFollows.error ? (
            <Button
              label={socialCopy("retry", locale)}
              kind="secondary"
              onPress={() => {
                void social.opponentFollows.retry();
              }}
            />
          ) : null}
          {allowed && !isOpponent && !state.loading && !state.error && !items.length ? (
            <>
              <Text style={s.h2}>
                {socialCopy(
                  id === social.connection.user?.id
                    ? kind === "followers"
                      ? "noFollowers"
                      : "noFollowing"
                    : kind === "followers"
                      ? "noPlayerFollowers"
                      : "noPlayerFollowing",
                  locale,
                )}
              </Text>
              <Text style={s.body}>{socialCopy("findPlayersInLeague", locale)}</Text>
              <Button
                label={socialCopy("league", locale)}
                kind="secondary"
                onPress={() => navigation.navigate("Main", { screen: "League" })}
              />
            </>
          ) : null}
          {action.key === key && action.error ? (
            <Text accessibilityLiveRegion="polite" style={[s.body, { color: C.danger }]}>
              {socialCopy("saveError", locale)}
            </Text>
          ) : null}
          {awardRetry?.key === key ? (
            <>
              <Text style={s.body}>{socialCopy("awardSaveError", locale)}</Text>
              <Button
                label={socialCopy("retry", locale)}
                kind="secondary"
                onPress={() => {
                  void saveConnectionAchievement(awardRetry.id, awardRetry.token);
                }}
              />
            </>
          ) : null}
        </View>
        {allowed
          ? items.map((player, index) => (
              <View
                key={player.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  minHeight: 92,
                  paddingHorizontal: 14,
                  borderTopWidth: index ? 1 : 0,
                  borderColor: C.lineStrong,
                  gap: 12,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={player.name}
                  onPress={() =>
                    player.kind === "computer"
                      ? navigation.push("LeagueOpponentProfile", {
                          id: player.id,
                          cohortId: player.id.split(":")[1],
                          viewerId: social.connection.user?.id,
                        })
                      : player.id === social.connection.user?.id
                        ? navigation.navigate("Main", { screen: "Progress" })
                        : navigation.push("PublicPlayerProfile", { id: player.id })
                  }
                  style={({ pressed }) => [
                    {
                      flex: 1,
                      minHeight: 92,
                      paddingVertical: 12,
                      justifyContent: "center",
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      flex: 1,
                    }}
                  >
                    <SocialAvatar
                      name={player.name}
                      avatarSeed={player.avatarSeed}
                      size={64}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[s.h3, { fontSize: 18, lineHeight: 24 }]}>
                        {player.name}
                      </Text>
                      {player.handle ? (
                        <Text style={s.small}>@{player.handle}</Text>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
                {player.id !== social.connection.user?.id ? (
                  <ProfileFollowButton
                    compact
                    following={player.isFollowing}
                    label={socialCopy(
                      player.isFollowing ? "following" : "follow",
                      locale,
                    )}
                    accessibilityLabel={`${socialCopy(player.isFollowing ? "unfollow" : "follow", locale)} ${player.name}`}
                    busy={action.key === key && action.busyId === player.id}
                    disabled={
                      !!(action.key === key && action.busyId) ||
                      (player.kind === "computer" &&
                        (!social.opponentFollows.ready || !!social.opponentFollows.error))
                    }
                    onPress={() => {
                      void toggleFollow(player);
                    }}
                  />
                ) : null}
              </View>
            ))
          : null}
        {allowed && !isOpponent && state.cursor ? (
          <Button
            label={socialCopy("loadMore", locale)}
            kind="secondary"
            disabled={state.loading}
            onPress={() => {
              void load(state.cursor);
            }}
          />
        ) : null}
      </View>
    </Page>
  );
}
