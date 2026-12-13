import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { Button, Page } from "../components/ui";
import { SocialAvatar } from "../components/SocialAvatar";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
import type { PublicPlayer } from "../social/networkTypes";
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
  const owner = route.params?.name ?? socialCopy("yourProfile", locale);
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
  async function load(cursor: string | null = null) {
    if (!allowed || !id) return;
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
  const items = state.key === key ? state.items : [];
  return (
    <Page>
      <Text accessibilityRole="header" style={s.h2}>
        {owner}
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["followers", "following"] as const).map((tab) => (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === kind }}
            onPress={() => navigation.setParams({ kind: tab })}
            style={{
              flex: 1,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: 2,
              borderColor: tab === kind ? C.green : C.line,
            }}
          >
            <Text style={s.h3}>{socialCopy(tab, locale)}</Text>
          </Pressable>
        ))}
      </View>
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
      {allowed && state.loading ? (
        <ActivityIndicator
          accessibilityLabel={socialCopy("loading", locale)}
          color={C.green}
        />
      ) : null}
      {allowed && state.error ? (
        <>
          <Text style={s.body}>{socialCopy("loadError", locale)}</Text>
          <Button
            label={socialCopy("retry", locale)}
            onPress={() => setVersion((value) => value + 1)}
          />
        </>
      ) : null}
      {allowed && !state.loading && !state.error && !items.length ? (
        <>
          <Text style={s.h2}>
            {socialCopy(kind === "followers" ? "noFollowers" : "noFollowing", locale)}
          </Text>
          <Text style={s.body}>{socialCopy("findPlayersInLeague", locale)}</Text>
          <Button
            label={socialCopy("league", locale)}
            kind="secondary"
            onPress={() => navigation.navigate("Main", { screen: "League" })}
          />
        </>
      ) : null}
      {allowed
        ? items.map((player) => (
            <Pressable
              key={player.id}
              accessibilityRole="button"
              accessibilityLabel={player.name}
              onPress={() =>
                player.id === social.connection.user?.id
                  ? navigation.navigate("Main", { screen: "Progress" })
                  : navigation.push("PublicPlayerProfile", { id: player.id })
              }
              style={({ pressed }) => [
                s.row,
                {
                  minHeight: 88,
                  borderBottomWidth: 1,
                  borderColor: C.line,
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}
              >
                <SocialAvatar
                  name={player.name}
                  avatarSeed={player.avatarSeed}
                  size={56}
                />
                <View style={{ flex: 1 }}>
                  <Text style={s.h3}>{player.name}</Text>
                  <Text style={s.small}>@{player.handle}</Text>
                </View>
              </View>
              <ChevronRight size={20} color={C.muted} />
            </Pressable>
          ))
        : null}
      {allowed && state.cursor ? (
        <Button
          label={socialCopy("loadMore", locale)}
          kind="secondary"
          disabled={state.loading}
          onPress={() => {
            void load(state.cursor);
          }}
        />
      ) : null}
    </Page>
  );
}
