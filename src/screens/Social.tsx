import { Clock3, Medal, Share2, X } from "lucide-react-native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Image } from "expo-image";
import { useIsFocused } from "@react-navigation/native";
import { useLeagueSelfScroll } from "../hooks/useLeagueSelfScroll";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Button, Link, Page } from "../components/ui";
import { SocialAvatar } from "../components/SocialAvatar";
import { LeagueSelfAvatar } from "../components/LeagueSelfAvatar";
import { PublicPlayerIdentity } from "../components/PublicPlayerIdentity";
import { PublicPlayerProgress } from "../components/PublicPlayerProgress";
import { LeagueJourney, LeagueTierRail } from "../components/LeagueJourney";
import { LeagueZoneDivider } from "../components/LeagueZoneDivider";
import { AchievementCollection, AchievementIcon } from "../components/ProfileSocial";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy, practicePlayerName, leagueTitle } from "../i18n/social";
import { useApp } from "../state/AppState";
import { practicePlayers, practicePlayerXP } from "../social/practiceLeague";
import {
  leagueZoneMarkers,
  sharedLeaguePresentation,
} from "../social/leaguePresentation";
import { weeklyPractice } from "../social/achievements";
import { useSocial } from "../social/SocialProvider";
import { leaguePlayerAvatarSeed } from "../social/leagueOpponentAvatar";
import {
  leagueScreenState,
  hasUnsubmittedPractice,
  leagueSavePending,
} from "../social/leagueScreenState";
import { trainingDestination } from "../navigation/training";
import { useAchievements } from "../social/useAchievements";
import type {
  LeagueZone,
  SharedLeague,
  SharedLeagueStanding,
} from "../social/networkTypes";
import {
  trackCopy,
  trackTitle,
  trackDescription,
  trackTarget,
  trackLevel,
  trackRequirement,
} from "../i18n/achievementTracks";
import { shareAchievement } from "../social/shareAchievement";
export function Achievements({ navigation }: { navigation: any }) {
  return (
    <Page>
      <AchievementCollection
        onOpen={(id) => navigation.navigate("AchievementDetail", { id })}
      />
    </Page>
  );
}

export function AchievementDetail({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  // Native full-screen modals need an inset provider in their own presentation.
  return (
    <SafeAreaProvider>
      <AchievementDetailContent route={route} navigation={navigation} />
    </SafeAreaProvider>
  );
}

function AchievementDetailContent({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const awards = useAchievements();
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState(false);
  const requested = route.params?.id;
  const item = [...awards.tracks, ...awards.archivedTracks].find(
    (row) => row.id === requested || row.levels.some((level) => level.id === requested),
  );
  const nextTarget = item
    ? (item.next?.target ?? item.levels[item.levels.length - 1].target)
    : 1;
  const value = item ? Math.max(0, Math.min(item.value, nextTarget)) : 0;
  const earnedAt = item?.current?.earnedAt;
  const largeText = fontScale > 1.3;
  const artworkSize = Math.max(
    72,
    Math.min(
      260,
      width - 80,
      ((height - insets.top - insets.bottom - 120) * 0.44) / Math.max(1, fontScale),
    ),
  );
  return (
    <SafeAreaView edges={["top", "right", "bottom", "left"]} style={s.page}>
      <View style={detailStyles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={trackCopy("closeDetails", locale)}
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [
            detailStyles.headerButton,
            pressed && detailStyles.pressed,
          ]}
        >
          <X size={28} color={C.muted} />
        </Pressable>
        {item?.level ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={socialCopy(sharing ? "sharing" : "share", locale)}
            accessibilityState={{ disabled: sharing }}
            disabled={sharing}
            onPress={() => {
              setSharing(true);
              setShareError(false);
              void shareAchievement(
                trackTitle(item, locale),
                `Breakaway · ${trackTitle(item, locale)} · ${trackLevel(item, locale)}\n${trackTarget(item, item.current!.target, locale)}\n${earnedAt ? new Date(earnedAt).toLocaleDateString(locale) : ""}\n${socialCopy("achievementSource", locale)}`,
              )
                .catch(() => setShareError(true))
                .finally(() => setSharing(false));
            }}
            style={({ pressed }) => [
              detailStyles.headerButton,
              pressed && detailStyles.pressed,
            ]}
          >
            {sharing ? (
              <ActivityIndicator color={C.muted} />
            ) : (
              <Share2 size={24} color={C.muted} />
            )}
          </Pressable>
        ) : null}
      </View>
      <View
        style={[
          detailStyles.body,
          {
            gap: largeText ? 16 : 28,
            paddingBottom: largeText ? 16 : Math.min(96, height * 0.12),
          },
        ]}
      >
        {item ? (
          <>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${trackTitle(item, locale)}, ${trackLevel(item, locale)}`}
              style={detailStyles.artwork}
            >
              <AchievementIcon item={item} size={artworkSize} />
            </View>
            <Text style={[s.h2, detailStyles.centered]}>{trackTitle(item, locale)}</Text>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: nextTarget, now: value }}
              accessibilityLabel={`${trackTitle(item, locale)}. ${trackDescription(item, locale)}`}
              style={[detailStyles.progress, { backgroundColor: C.soft }]}
            >
              <View
                style={[
                  detailStyles.progressFill,
                  { width: `${(value / nextTarget) * 100}%`, backgroundColor: C.green },
                ]}
              />
              <Text style={[s.small, detailStyles.progressText, { color: C.ink }]}>
                {value}/{nextTarget}
              </Text>
            </View>
            <Text style={[s.body, detailStyles.centered]}>
              {item.archived ? `${trackCopy("archived", locale)} · ` : ""}
              {trackRequirement(item, locale)}
            </Text>
          </>
        ) : (
          <Text style={[s.body, detailStyles.centered]}>
            {socialCopy("achievementBody", locale)}
          </Text>
        )}
        {shareError ? (
          <Text accessibilityLiveRegion="polite" style={[s.small, detailStyles.centered]}>
            {socialCopy("shareError", locale)}
          </Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
const detailStyles = StyleSheet.create({
  header: {
    minHeight: 64,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.65 },
  body: {
    flex: 1,
    paddingHorizontal: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  artwork: { alignItems: "center", justifyContent: "center", flexShrink: 1 },
  centered: { textAlign: "center" },
  progress: {
    width: "100%",
    minHeight: 24,
    borderRadius: 12,
    overflow: "hidden",
    justifyContent: "center",
  },
  progressFill: { position: "absolute", top: 0, bottom: 0, left: 0, opacity: 0.25 },
  progressText: {
    textAlign: "center",
    fontFamily: systemFontFamily,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    paddingVertical: 2,
  },
});

export { PlayerConnections } from "./PlayerConnections";
export function PracticePlayerProfile({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { s } = useTheme();
  const { locale } = useLocale();
  const { savedData, catalog } = useApp();
  const player = practicePlayers.find((item) => item.id === route.params?.id);
  const name = player ? practicePlayerName(player.number, locale) : "";
  useEffect(() => {
    navigation.setOptions({ title: name || socialCopy("playerProfile", locale) });
  }, [navigation, name, locale]);
  if (!player)
    return (
      <Page>
        <Text style={s.body}>{socialCopy("noResults", locale)}</Text>
      </Page>
    );
  const local = weeklyPractice(savedData, catalog, new Date());
  const xp = practicePlayerXP(player.id, local.start, new Date());
  return (
    <Page>
      <View style={{ alignItems: "center", gap: 12, paddingTop: 8 }}>
        <SocialAvatar name={name} size={160} />
        <Text accessibilityRole="header" style={s.h1}>
          {name}
        </Text>
      </View>
      <View style={s.row}>
        <Text style={s.body}>{socialCopy("weeklyXP", locale)}</Text>
        <Text style={s.h2}>{xp} XP</Text>
      </View>
      <Text style={s.small}>{socialCopy("starterProfileBody", locale)}</Text>
    </Page>
  );
}
export function League({ navigation }: { navigation: any }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const { data, savedData, catalog, error: saveError } = useApp();
  const social = useSocial();
  const focused = useIsFocused();
  const local = weeklyPractice(savedData, catalog, new Date());
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const previewOpen = useRef(false);
  previewOpen.current = __DEV__ && preview;
  useEffect(() => {
    if (focused && !previewOpen.current) social.refresh();
  }, [focused, local.start, social.refresh]);
  useEffect(() => {
    setPreview(false);
  }, [focused, social.connection.user?.id]);
  const league = social.league;
  const remaining = Math.max(0, Date.parse(league?.end ?? local.end) - Date.now());
  const days = Math.floor(remaining / 86400000),
    hours = Math.floor(remaining / 3600000) % 24;
  const presentation = sharedLeaguePresentation(league);
  const bodyState = leagueScreenState({
    ...social,
    hasWeeklyPractice: local.drills > 0,
    hasUnsubmittedPractice: hasUnsubmittedPractice(data.active),
    localSavePending: leagueSavePending(data, savedData, catalog),
    localSaveError: !!saveError,
  });
  useLayoutEffect(() => {
    navigation.setOptions({
      title:
        __DEV__ && preview
          ? socialCopy("previewLeague", locale)
          : league
            ? leagueTitle(presentation.tier, locale)
            : socialCopy("league", locale),
    });
  }, [navigation, league?.tier, locale, presentation.tier, preview]);
  const startTraining = () => navigation.navigate("Main", trainingDestination("Plan"));
  if (__DEV__ && preview)
    return <LeagueDevelopmentPreview onClose={() => setPreview(false)} />;
  return (
    <View style={s.page}>
      <View style={[leagueStyles.header, { borderBottomColor: C.line }]}>
        <View style={leagueStyles.countdownRow}>
          <View
            accessible
            accessibilityLabel={`${socialCopy("endsIn", locale)} ${days} ${locale === "es" ? "días" : "days"} ${hours} h. ${socialCopy("resets", locale)}`}
            style={leagueStyles.countdown}
          >
            <Clock3 size={14} color={C.trainingDate} />
            <Text
              style={[s.small, leagueStyles.countdownText, { color: C.trainingDate }]}
            >
              {days > 0
                ? `${days} ${locale === "es" ? (days === 1 ? "día" : "días") : days === 1 ? "day" : "days"}`
                : `${hours} h`}
            </Text>
          </View>
        </View>
        <LeagueTierRail league={presentation} onOpen={setSelected} />
      </View>
      <LeagueJourney
        league={presentation}
        selected={selected}
        onClose={() => setSelected(null)}
      />
      {bodyState === "active" ? (
        <LeagueStandings
          league={league}
          selfId={social.connection.user?.id}
          refreshing={social.loading}
          onRefresh={social.refresh}
          onPlayerPress={(player) =>
            player.id === social.connection.user?.id
              ? navigation.navigate("Progress")
              : player.kind === "computer"
                ? navigation.navigate("LeagueOpponentProfile", {
                    id: player.id,
                    cohortId: league?.cohortId,
                    viewerId: social.connection.user?.id,
                  })
                : navigation.navigate("PublicPlayerProfile", { id: player.id })
          }
        />
      ) : (
        <ScrollView contentContainerStyle={leagueStyles.body}>
          <View style={leagueStyles.message}>
            {bodyState === "inactive" ? (
              <>
                <View
                  accessible={false}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  <Image
                    source={require("../../assets/leagues/states/weekly-idle-ranking.png")}
                    style={leagueStyles.artwork}
                    contentFit="contain"
                    accessible={false}
                    transition={0}
                  />
                </View>
                <Text style={[s.body, leagueStyles.centered, { color: C.ink }]}>
                  {socialCopy("startWeeklyLeague", locale)}
                </Text>
                <View style={leagueStyles.action}>
                  <Button
                    label={socialCopy("startTraining", locale)}
                    onPress={startTraining}
                  />
                </View>
              </>
            ) : bodyState === "profileUnavailable" ? (
              <>
                <Text style={[s.body, leagueStyles.centered]}>
                  {socialCopy("leagueProfileUnavailable", locale)}
                </Text>
                <Button
                  label={socialCopy("reviewSettings", locale)}
                  kind="secondary"
                  onPress={() => navigation.navigate("Settings")}
                />
              </>
            ) : bodyState === "saving" || bodyState === "saveError" ? (
              <>
                {bodyState === "saving" ? <ActivityIndicator color={C.green} /> : null}
                <Text
                  accessibilityLiveRegion="polite"
                  style={[s.body, leagueStyles.centered]}
                >
                  {socialCopy(
                    bodyState === "saving" ? "savingTraining" : "trainingNotSaved",
                    locale,
                  )}
                </Text>
                {/* The app-wide storage alert owns the existing save-retry action. */}
              </>
            ) : bodyState === "resume" ? (
              <>
                <Text style={[s.body, leagueStyles.centered]}>
                  {socialCopy("finishToSubmit", locale)}
                </Text>
                <Button
                  label={socialCopy("resumeSession", locale)}
                  onPress={() => navigation.navigate("Practice")}
                />
              </>
            ) : bodyState === "syncing" ? (
              <>
                <ActivityIndicator color={C.green} />
                <Text
                  accessibilityLiveRegion="polite"
                  style={[s.body, leagueStyles.centered]}
                >
                  {socialCopy("syncingPractice", locale)}
                </Text>
              </>
            ) : bodyState === "loading" ? (
              <ActivityIndicator
                color={C.green}
                accessibilityLabel={socialCopy("loading", locale)}
              />
            ) : bodyState === "error" ? (
              <>
                <Text
                  accessibilityLiveRegion="polite"
                  style={[s.body, leagueStyles.centered]}
                >
                  {socialCopy(
                    social.syncError || local.drills > 0
                      ? "syncError"
                      : "publicLoadError",
                    locale,
                  )}
                </Text>
                <Button
                  label={socialCopy("retry", locale)}
                  kind="secondary"
                  onPress={social.refresh}
                />
              </>
            ) : (
              <>
                <Text style={[s.body, leagueStyles.centered]}>
                  {socialCopy(
                    bodyState === "unavailable"
                      ? "sharedUnavailable"
                      : bodyState === "accountError"
                        ? "networkIssue"
                        : !social.connection.user
                          ? "signInToLeague"
                          : !social.connection.user.verified
                            ? "verifyEmail"
                            : "joinPrompt",
                    locale,
                  )}
                </Text>
                <Button
                  label={socialCopy(
                    bodyState !== "account"
                      ? "connectPlayers"
                      : !social.connection.user
                        ? "signIn"
                        : !social.connection.user.verified
                          ? "continueVerification"
                          : social.own
                            ? "joinLeague"
                            : "createPlayerProfile",
                    locale,
                  )}
                  kind={bodyState === "account" ? "primary" : "secondary"}
                  onPress={() => navigation.navigate("SocialAccount")}
                />
              </>
            )}
            {__DEV__ ? (
              <Button
                label={socialCopy("previewLeague", locale)}
                kind="secondary"
                onPress={() => setPreview(true)}
              />
            ) : null}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function LeagueDevelopmentPreview({ onClose }: { onClose: () => void }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const [selected, setSelected] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [fixture] = useState(() =>
    __DEV__
      ? (
          require("../social/leaguePreview") as typeof import("../social/leaguePreview")
        ).createLeaguePreview()
      : null,
  );
  if (!__DEV__ || !fixture) return null;
  const presentation = sharedLeaguePresentation(fixture.league);
  const player = fixture.league.items.find((row) => row.player.id === playerId);
  return (
    <View style={s.page}>
      <View style={leagueStyles.previewNotice}>
        <Text style={[s.small, { flex: 1 }]}>
          {socialCopy(player ? "sampleProfileLabel" : "leaguePreviewLabel", locale)}
        </Text>
        <Link label={socialCopy("closeLeaguePreview", locale)} onPress={onClose} />
      </View>
      <View style={{ flex: 1 }}>
        <View
          style={{ flex: 1 }}
          pointerEvents={player ? "none" : "auto"}
          accessibilityElementsHidden={!!player}
          importantForAccessibility={player ? "no-hide-descendants" : "auto"}
        >
          <LeagueTierRail league={presentation} onOpen={setSelected} />
          <LeagueJourney
            league={presentation}
            selected={selected}
            onClose={() => setSelected(null)}
          />
          <LeagueStandings
            league={fixture.league}
            selfId={fixture.selfId}
            onPlayerPress={(player) => setPlayerId(player.id)}
            preview
          />
        </View>
        {player ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]}>
            <Page>
              <Link
                label={socialCopy("backToStandings", locale)}
                onPress={() => setPlayerId(null)}
              />
              <PublicPlayerIdentity
                name={`${socialCopy("samplePlayer", locale)} ${player.rank}`}
                handle={player.player.handle}
                position={player.player.position}
                card={fixture.profiles[player.player.id].playerCard}
                totalXp={fixture.profiles[player.player.id].totalXp}
              />
              <PublicPlayerProgress progress={fixture.profiles[player.player.id]} />
            </Page>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function LeagueStandings({
  league,
  selfId,
  refreshing = false,
  onRefresh,
  onPlayerPress,
  preview = false,
}: {
  league: SharedLeague | null;
  selfId?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  onPlayerPress?: (player: SharedLeagueStanding["player"]) => void;
  preview?: boolean;
}) {
  const { C } = useTheme();
  const { locale } = useLocale();
  const focused = useIsFocused();
  const selfScroll = useLeagueSelfScroll({ league, selfId, focused });
  return (
    <ScrollView
      key={selfScroll.scrollKey}
      ref={selfScroll.scrollRef}
      onLayout={selfScroll.onViewportLayout}
      onContentSizeChange={selfScroll.onContentSizeChange}
      onScrollBeginDrag={selfScroll.onScrollBeginDrag}
      accessibilityLabel={socialCopy("standings", locale)}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={leagueStyles.standings}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={C.green}
          />
        ) : undefined
      }
    >
      {leagueZoneMarkers(league).map(({ standing: row, before, after }) => (
        <View
          key={row.player.id}
          onLayout={row.player.id === selfId ? selfScroll.onSelfLayout : undefined}
        >
          {before ? <LeagueZoneDivider zone={before} /> : null}
          <StandingRow
            name={
              preview
                ? `${socialCopy("samplePlayer", locale)} ${row.rank}`
                : row.player.name
            }
            xp={row.xp}
            avatarSeed={leaguePlayerAvatarSeed(row.player)}
            avatarName={row.player.handle?.trim() || row.player.name}
            avatarOwner={
              !preview && row.player.kind === "real" && row.player.id === selfId
                ? selfId
                : undefined
            }
            rank={row.rank}
            self={row.player.id === selfId}
            zone={row.zone}
            onPress={onPlayerPress ? () => onPlayerPress(row.player) : undefined}
          />
          {after ? <LeagueZoneDivider zone={after} /> : null}
        </View>
      ))}
    </ScrollView>
  );
}
const leagueStyles = StyleSheet.create({
  previewNotice: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  header: { borderBottomWidth: 1, paddingBottom: 8 },
  countdownRow: {
    paddingLeft: 20,
    paddingRight: 8,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  countdown: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  countdownText: {
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontVariant: ["tabular-nums"],
  },
  standings: { paddingVertical: 8 },
  body: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  message: { width: "100%", maxWidth: 320, alignItems: "center", gap: 20 },
  artwork: { width: 156, height: 140 },
  centered: { textAlign: "center" },
  action: { width: "100%", maxWidth: 256, marginTop: 4 },
  standing: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    minHeight: 92,
  },
  rank: {
    width: 24,
    textAlign: "center",
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  medal: { width: 24, height: 32, alignItems: "center", justifyContent: "center" },
  medalRank: {
    position: "absolute",
    top: 1,
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 11,
    lineHeight: 16,
    color: "#142018",
  },
  playerDetails: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stackedDetails: { flexDirection: "column", alignItems: "stretch", gap: 4 },
  playerIdentity: { flex: 1, minWidth: 0, gap: 2 },
  stackedIdentity: { flex: 0 },
  name: { flexShrink: 1, fontSize: 17, lineHeight: 24 },
  xp: {
    fontVariant: ["tabular-nums"],
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontSize: 17,
    lineHeight: 24,
  },
});

function StandingRow({
  name,
  avatarName = name,
  avatarSeed,
  avatarOwner,
  xp,
  rank = null,
  self = false,
  zone = "hold",
  onPress,
}: {
  name: string;
  avatarName?: string;
  avatarSeed?: string;
  avatarOwner?: string;
  xp: number;
  rank?: number | null;
  self?: boolean;
  zone?: LeagueZone;
  onPress?: () => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const { width, fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.25;
  const avatarSize = width <= 340 ? 52 : 60;
  const rankColor =
    zone === "promotion" ? C.green : zone === "demotion" ? C.danger : C.muted;
  const medalColor = rank === 1 ? "#E5B650" : rank === 2 ? "#BFCAD0" : "#CE8D5D";
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${rank ?? socialCopy("unranked", locale)}, ${self ? `${socialCopy("you", locale)}, ` : ""}${name}, ${xp} XP${zone === "hold" ? "" : `, ${socialCopy(zone === "promotion" ? "promotionZone" : "demotionZone", locale)}`}`}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        leagueStyles.standing,
        {
          backgroundColor: self ? C.white : "transparent",
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      {rank !== null && rank <= 3 ? (
        <View
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={leagueStyles.medal}
        >
          <Medal size={30} color={medalColor} fill={medalColor} strokeWidth={1.5} />
          <Text style={leagueStyles.medalRank}>{rank}</Text>
        </View>
      ) : (
        <Text style={[s.h3, leagueStyles.rank, { color: rankColor }]}>{rank ?? "—"}</Text>
      )}
      {avatarOwner ? (
        <LeagueSelfAvatar
          name={avatarName}
          owner={avatarOwner}
          avatarSeed={avatarSeed}
          size={avatarSize}
        />
      ) : (
        <SocialAvatar
          name={avatarName}
          avatarSeed={avatarSeed}
          size={avatarSize}
          fallback="initial"
        />
      )}
      <View style={[leagueStyles.playerDetails, stacked && leagueStyles.stackedDetails]}>
        <View
          style={[leagueStyles.playerIdentity, stacked && leagueStyles.stackedIdentity]}
        >
          <Text style={[s.h3, leagueStyles.name, { color: self ? C.green : C.ink }]}>
            {name}
          </Text>
        </View>
        <Text
          style={[
            s.h3,
            leagueStyles.xp,
            { color: self ? C.green : zone === "demotion" ? C.danger : C.muted },
          ]}
        >
          {xp} XP
        </Text>
      </View>
    </Pressable>
  );
}
