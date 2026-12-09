import { Clock3, Medal, RefreshCw, Share2, X } from "lucide-react-native";
import { useEffect, useLayoutEffect, useState } from "react";
import { Image } from "expo-image";
import { useIsFocused } from "@react-navigation/native";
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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Page } from "../components/ui";
import { SocialAvatar } from "../components/SocialAvatar";
import { LeagueJourney, LeagueTierRail } from "../components/LeagueJourney";
import { LeagueZoneDivider } from "../components/LeagueZoneDivider";
import { AchievementCollection, AchievementIcon } from "../components/ProfileSocial";
import { useTheme } from "../theme/ThemeProvider";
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
import { leagueScreenState } from "../social/leagueScreenState";
import { trainingDestination } from "../navigation/training";
import { useAchievements } from "../social/useAchievements";
import type { LeagueZone } from "../social/networkTypes";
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
            {item.level ? (
              <Text style={[s.h3, detailStyles.centered]}>
                {trackTitle(item, locale)}
              </Text>
            ) : null}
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
            <Text style={[s.h2, detailStyles.centered]}>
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
    fontFamily: "Archivo_600SemiBold",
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
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={s.h2}>
          {socialCopy("weeklyProgress", locale)}
        </Text>
        <View style={s.row}>
          <Text style={s.body}>{socialCopy("weeklyXP", locale)}</Text>
          <Text style={s.h2}>{xp} XP</Text>
        </View>
      </View>
      <Text style={s.small}>{socialCopy("starterProfileBody", locale)}</Text>
    </Page>
  );
}
export function League({ navigation }: { navigation: any }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const { savedData, catalog } = useApp();
  const social = useSocial();
  const focused = useIsFocused();
  const local = weeklyPractice(savedData, catalog, new Date());
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (focused) social.refresh();
  }, [focused, local.start, social.refresh]);
  const league = social.league;
  const remaining = Math.max(0, Date.parse(league?.end ?? local.end) - Date.now());
  const days = Math.floor(remaining / 86400000),
    hours = Math.floor(remaining / 3600000) % 24;
  const presentation = sharedLeaguePresentation(league);
  const bodyState = leagueScreenState(social);
  useLayoutEffect(() => {
    navigation.setOptions({
      title: league
        ? leagueTitle(presentation.tier, locale)
        : socialCopy("league", locale),
    });
  }, [navigation, league?.tier, locale, presentation.tier]);
  const startTraining = () => navigation.navigate("Main", trainingDestination("Plan"));
  return (
    <View style={s.page}>
      <View style={[leagueStyles.header, { borderBottomColor: C.line }]}>
        <View style={leagueStyles.countdownRow}>
          <View
            accessible
            accessibilityLabel={`${socialCopy("endsIn", locale)} ${days} ${locale === "es" ? "días" : "days"} ${hours} h. ${socialCopy("resets", locale)}`}
            style={leagueStyles.countdown}
          >
            <Clock3 size={14} color={C.muted} />
            <Text style={[s.small, leagueStyles.countdownText]}>
              {days > 0
                ? `${days} ${locale === "es" ? (days === 1 ? "día" : "días") : days === 1 ? "day" : "days"}`
                : `${hours} h`}
            </Text>
          </View>
          {bodyState === "active" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={socialCopy("refreshStandings", locale)}
              onPress={social.refresh}
              style={leagueStyles.refresh}
            >
              <RefreshCw size={18} color={C.muted} />
            </Pressable>
          ) : null}
        </View>
        <LeagueTierRail league={presentation} onOpen={setSelected} />
      </View>
      <LeagueJourney
        league={presentation}
        selected={selected}
        onClose={() => setSelected(null)}
      />
      {bodyState === "active" ? (
        <ScrollView
          accessibilityLabel={socialCopy("standings", locale)}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={leagueStyles.standings}
          refreshControl={
            <RefreshControl
              refreshing={social.loading}
              onRefresh={social.refresh}
              tintColor={C.green}
            />
          }
        >
          {leagueZoneMarkers(league).map(({ standing: row, before, after }) => {
            const self = row.player.id === social.connection.user?.id;
            return (
              <View key={row.player.id}>
                {before ? <LeagueZoneDivider zone={before} /> : null}
                <StandingRow
                  name={row.player.name}
                  xp={row.xp}
                  rank={row.rank}
                  self={self}
                  zone={row.zone}
                  onPress={() =>
                    self
                      ? navigation.navigate("Progress")
                      : navigation.navigate("PublicPlayerProfile", { id: row.player.id })
                  }
                />
                {after ? <LeagueZoneDivider zone={after} /> : null}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={leagueStyles.body}>
          <View style={leagueStyles.message}>
            {bodyState === "inactive" || bodyState === "training" ? (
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
                  {socialCopy(
                    bodyState === "inactive" ? "startWeeklyLeague" : "trainAtYourPace",
                    locale,
                  )}
                </Text>
                <View style={leagueStyles.action}>
                  <Button
                    label={socialCopy("startTraining", locale)}
                    onPress={startTraining}
                  />
                </View>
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
                  {socialCopy(social.syncError ? "syncError" : "publicLoadError", locale)}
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
                        : "joinPrompt",
                    locale,
                  )}
                </Text>
                <Button
                  label={socialCopy("connectPlayers", locale)}
                  kind={bodyState === "account" ? "primary" : "secondary"}
                  onPress={() => navigation.navigate("SocialAccount")}
                />
              </>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
const leagueStyles = StyleSheet.create({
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
    textTransform: "uppercase",
    fontFamily: "Archivo_600SemiBold",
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
  refresh: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
  },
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
    fontFamily: "Archivo_600SemiBold",
    fontVariant: ["tabular-nums"],
  },
  medal: { width: 24, height: 32, alignItems: "center", justifyContent: "center" },
  medalRank: {
    position: "absolute",
    top: 1,
    fontFamily: "Archivo_600SemiBold",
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
  name: { flex: 1, flexShrink: 1, fontSize: 17, lineHeight: 24 },
  stackedName: { flex: 0 },
  xp: {
    fontVariant: ["tabular-nums"],
    fontFamily: "Archivo_500Medium",
    fontSize: 17,
    lineHeight: 24,
  },
});

function StandingRow({
  name,
  xp,
  rank = null,
  self = false,
  zone = "hold",
  onPress,
}: {
  name: string;
  xp: number;
  rank?: number | null;
  self?: boolean;
  zone?: LeagueZone;
  onPress: () => void;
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
      accessibilityRole="button"
      accessibilityLabel={`${rank ?? socialCopy("unranked", locale)}, ${self ? `${socialCopy("you", locale)}, ` : ""}${name}, ${xp} XP${zone === "hold" ? "" : `, ${socialCopy(zone === "promotion" ? "promotionZone" : "demotionZone", locale)}`}`}
      onPress={onPress}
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
      <SocialAvatar name={name} size={avatarSize} />
      <View style={[leagueStyles.playerDetails, stacked && leagueStyles.stackedDetails]}>
        <Text
          style={[
            s.h3,
            leagueStyles.name,
            stacked && leagueStyles.stackedName,
            { color: self && zone !== "hold" ? rankColor : C.ink },
          ]}
        >
          {name}
        </Text>
        <Text
          style={[
            s.h3,
            leagueStyles.xp,
            { color: zone === "demotion" ? C.danger : C.muted },
          ]}
        >
          {xp} XP
        </Text>
      </View>
    </Pressable>
  );
}
