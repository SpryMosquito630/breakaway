import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Button, Page } from "../components/ui";
import { PublicPlayerIdentity } from "../components/PublicPlayerIdentity";
import { PublicPlayerProgress } from "../components/PublicPlayerProgress";
import { ProfileFollowButton } from "../components/ProfileFollowButton";
import { overviewStyles } from "../components/ProfileSocial";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { useSocial } from "../social/SocialProvider";
import type { PublicPlayer, SharedPlayerProgress } from "../social/networkTypes";
import {
  achievementActionToken,
  recordAchievementAction,
} from "../social/lifetimeStores";
export function PublicPlayerProfile({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const { fontScale } = useWindowDimensions();
  const social = useSocial();
  const viewer = social.connection.user?.id;
  const id = typeof route.params?.id === "string" ? route.params.id : "";
  const [state, setState] = useState<{
    id: string;
    viewer: string | undefined;
    player: PublicPlayer | null;
    loading: boolean;
    error: boolean;
  }>({
    id: "",
    viewer: undefined,
    player: null,
    loading: true,
    error: false,
  });
  const [sharedState, setSharedState] = useState<{
    id: string;
    viewer: string | undefined;
    progress: SharedPlayerProgress | null;
    loading: boolean;
    error: boolean;
  }>({ id: "", viewer: undefined, progress: null, loading: true, error: false });
  const [version, setVersion] = useState(0);
  const [progressVersion, setProgressVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [awardRetry, setAwardRetry] = useState<{ id: string; token: number } | null>(
    null,
  );
  const [blocked, setBlocked] = useState(false);
  const allowed =
    social.connection.configured &&
    social.connection.eligible &&
    social.connection.user?.verified;
  useEffect(() => {
    if (!allowed || !id) return;
    let live = true;
    setBlocked(false);
    setAwardRetry(null);
    setState({
      id,
      viewer,
      player: null,
      loading: true,
      error: false,
    });
    void social.network
      .getPlayer(id)
      .then((player) => {
        if (live)
          setState({
            id,
            viewer,
            player,
            loading: false,
            error: false,
          });
      })
      .catch(() => {
        if (live)
          setState({
            id,
            viewer,
            player: null,
            loading: false,
            error: true,
          });
      });
    return () => {
      live = false;
    };
  }, [id, viewer, allowed, version]);
  useEffect(() => {
    if (!allowed || !id) return;
    let live = true;
    setSharedState({ id, viewer, progress: null, loading: true, error: false });
    void social.network
      .getPlayerProgress(id)
      .then((progress) => {
        if (live) setSharedState({ id, viewer, progress, loading: false, error: false });
      })
      .catch(() => {
        if (live)
          setSharedState({ id, viewer, progress: null, loading: false, error: true });
      });
    return () => {
      live = false;
    };
  }, [id, viewer, allowed, version, progressVersion]);
  const player = state.id === id && state.viewer === viewer ? state.player : null;
  const sharedCurrent = sharedState.id === id && sharedState.viewer === viewer;
  const progress = player && sharedCurrent ? sharedState.progress : null;
  const progressLoading = !!player && (!sharedCurrent || sharedState.loading);
  useEffect(() => {
    navigation.setOptions({ title: player?.name ?? socialCopy("playerProfile", locale) });
  }, [navigation, player?.name, locale]);
  async function action(change: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setSaveError(false);
    try {
      await change();
      social.refresh();
    } catch {
      setSaveError(true);
    } finally {
      setBusy(false);
    }
  }
  async function saveConnectionAchievement(playerId: string, token: number) {
    if (token !== achievementActionToken()) {
      setAwardRetry(null);
      return;
    }
    try {
      const ok = await recordAchievementAction(
        {
          type: "first-connection",
          id: playerId,
          followed: true,
          realPlayer: true,
        },
        token,
      );
      setAwardRetry(
        ok || token !== achievementActionToken() ? null : { id: playerId, token },
      );
    } catch {
      setAwardRetry(token !== achievementActionToken() ? null : { id: playerId, token });
    }
  }
  if (!allowed)
    return (
      <Page>
        {social.connection.eligible ? (
          <Text style={s.body}>{socialCopy("connectPlayers", locale)}</Text>
        ) : null}
        {social.connection.eligible ? (
          <Button
            label={socialCopy("playerAccount", locale)}
            onPress={() => navigation.navigate("SocialAccount")}
          />
        ) : null}
      </Page>
    );
  if (blocked)
    return (
      <Page>
        <Text style={s.body}>{socialCopy("blocked", locale)}</Text>
        <Button
          label={socialCopy("unblock", locale)}
          kind="secondary"
          disabled={busy}
          onPress={() => {
            void action(async () => {
              await social.network.unblockPlayer(id);
              setBlocked(false);
              setVersion((value) => value + 1);
            });
          }}
        />
      </Page>
    );
  return (
    <Page contentStyle={{ paddingTop: 16, paddingBottom: 24, gap: 20 }}>
      {state.loading ? (
        <ActivityIndicator
          accessibilityLabel={socialCopy("loading", locale)}
          color={C.green}
        />
      ) : null}
      {state.error ? (
        <>
          <Text style={s.body}>{socialCopy("publicLoadError", locale)}</Text>
          <Button
            label={socialCopy("retry", locale)}
            onPress={() => setVersion((value) => value + 1)}
          />
        </>
      ) : null}
      {!state.loading && !state.error && !player ? (
        <Text style={s.body}>{socialCopy("hiddenPlayer", locale)}</Text>
      ) : null}
      {player ? (
        <>
          <PublicPlayerIdentity
            name={player.name}
            handle={player.handle}
            position={player.position}
            avatarSeed={player.avatarSeed}
            card={progress?.playerCard ?? null}
            totalXp={progress?.totalXp ?? null}
            loading={progressLoading}
          />
          {player.id !== viewer ? (
            <ProfileFollowButton
              following={player.isFollowing}
              label={socialCopy(player.isFollowing ? "following" : "follow", locale)}
              accessibilityLabel={`${socialCopy(player.isFollowing ? "unfollow" : "follow", locale)} ${player.name}`}
              disabled={busy}
              busy={busy}
              onPress={() => {
                void action(async () => {
                  const actionToken = achievementActionToken();
                  const updated = await social.network.setFollowing(
                    player.id,
                    !player.isFollowing,
                  );
                  setState((previous) => ({ ...previous, player: updated }));
                  // This endpoint returns a real live-service player. Starter profiles
                  // never reach this screen or this successful-response branch.
                  if (
                    !player.isFollowing &&
                    updated?.isFollowing &&
                    updated.id === player.id
                  )
                    await saveConnectionAchievement(updated.id, actionToken);
                });
              }}
            />
          ) : null}
          <View
            style={{
              flexDirection: fontScale > 1.3 ? "column" : "row",
              gap: fontScale > 1.3 ? 12 : 0,
            }}
          >
            {(["following", "followers"] as const).map((kind) => {
              const count =
                kind === "followers" ? player.followerCount : player.followingCount;
              return (
                <Pressable
                  key={kind}
                  accessibilityRole="button"
                  accessibilityLabel={`${count ?? "—"} ${socialCopy(kind, locale)}`}
                  onPress={() =>
                    navigation.push("PlayerConnections", {
                      kind,
                      playerId: player.id,
                      name: player.name,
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
                  <Text style={s.h2}>{count ?? "—"}</Text>
                  <Text style={[s.sectionLabel, overviewStyles.heading]}>
                    {socialCopy(kind, locale)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {sharedCurrent && sharedState.error ? (
            <>
              <Text style={s.small}>{socialCopy("publicProgressError", locale)}</Text>
              <Button
                label={socialCopy("retry", locale)}
                kind="secondary"
                onPress={() => setProgressVersion((value) => value + 1)}
              />
            </>
          ) : null}
          {progressLoading ? (
            <ActivityIndicator
              accessibilityLabel={socialCopy("loading", locale)}
              color={C.green}
            />
          ) : (
            <PublicPlayerProgress progress={progress} />
          )}
          {player.id !== viewer ? (
            <Button
              label={socialCopy("block", locale)}
              kind="secondary"
              disabled={busy}
              onPress={() => {
                void action(async () => {
                  await social.network.blockPlayer(player.id);
                  setBlocked(true);
                });
              }}
            />
          ) : null}
        </>
      ) : null}
      {saveError ? (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {socialCopy("saveError", locale)}
        </Text>
      ) : null}
      {awardRetry ? (
        <Button
          kind="secondary"
          label={socialCopy("awardSaveError", locale)}
          disabled={busy}
          onPress={() => {
            void action(() => saveConnectionAchievement(awardRetry.id, awardRetry.token));
          }}
        />
      ) : null}
    </Page>
  );
}
