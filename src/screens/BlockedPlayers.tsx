import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { Button, Page } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
import type { PublicPlayer } from "../social/networkTypes";
export function BlockedPlayers() {
  const { s, C } = useTheme();
  const { locale } = useLocale();
  const social = useSocial();
  const focused = useIsFocused();
  const id = social.connection.user?.verified ? social.connection.user.id : null;
  const [state, setState] = useState<{
    owner: string | null;
    items: PublicPlayer[];
    cursor: string | null;
    loading: boolean;
    error: boolean;
  }>({ owner: null, items: [], cursor: null, loading: false, error: false });
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  async function load(cursor: string | null = null) {
    if (!id) return;
    const owner = id;
    setState((previous) => ({
      owner,
      items: cursor && previous.owner === owner ? previous.items : [],
      cursor,
      loading: true,
      error: false,
    }));
    try {
      const page = await social.network.getBlocked(cursor);
      setState((previous) =>
        previous.owner !== owner
          ? previous
          : {
              owner,
              items: cursor ? [...previous.items, ...page.items] : page.items,
              cursor: page.nextCursor,
              loading: false,
              error: false,
            },
      );
    } catch {
      setState((previous) =>
        previous.owner !== owner
          ? previous
          : { ...previous, loading: false, error: true },
      );
    }
  }
  useEffect(() => {
    if (focused && id) void load();
  }, [focused, id, version]);
  const items = state.owner === id ? state.items : [];
  return (
    <Page>
      {!id ? <Text style={s.body}>{socialCopy("connectPlayers", locale)}</Text> : null}
      {state.owner === id && state.loading ? (
        <ActivityIndicator
          accessibilityLabel={socialCopy("loading", locale)}
          color={C.green}
        />
      ) : null}
      {state.owner === id && state.error ? (
        <>
          <Text style={s.body}>{socialCopy("loadError", locale)}</Text>
          <Button
            label={socialCopy("retry", locale)}
            onPress={() => setVersion((value) => value + 1)}
          />
        </>
      ) : null}
      {id && !state.loading && !state.error && !items.length ? (
        <Text style={s.body}>{socialCopy("noBlockedPlayers", locale)}</Text>
      ) : null}
      {items.map((player) => (
        <View
          key={player.id}
          style={{
            gap: 12,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderColor: C.line,
          }}
        >
          <Text style={s.h3}>{player.name}</Text>
          <Button
            kind="secondary"
            label={socialCopy("unblock", locale)}
            accessibilityLabel={`${socialCopy("unblock", locale)} ${player.name}`}
            disabled={!!busy}
            onPress={() => {
              setBusy(player.id);
              void social.network
                .unblockPlayer(player.id)
                .then(() => {
                  setState((previous) =>
                    previous.owner !== id
                      ? previous
                      : {
                          ...previous,
                          items: previous.items.filter((item) => item.id !== player.id),
                        },
                  );
                  social.refresh();
                })
                .catch(() => setState((previous) => ({ ...previous, error: true })))
                .finally(() => setBusy(null));
            }}
          />
        </View>
      ))}
      {state.owner === id && state.cursor ? (
        <Button
          kind="secondary"
          label={socialCopy("loadMore", locale)}
          disabled={state.loading}
          onPress={() => {
            void load(state.cursor);
          }}
        />
      ) : null}
    </Page>
  );
}
