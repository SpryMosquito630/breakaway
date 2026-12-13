import { memo, useEffect, useMemo, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Image } from "expo-image";
import { useSocial } from "../social/SocialProvider";
import { useTrainingStreak } from "../social/useTrainingStreak";
import { useAchievements } from "../social/useAchievements";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import {
  ChevronRight,
  Flame,
  LockKeyhole,
  Medal,
  Shield,
  Zap,
} from "lucide-react-native";
import { useApp } from "../state/AppState";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy, leagueTierName } from "../i18n/social";
import { leagueTierForId } from "../social/practiceLeague";
import type { AchievementTrack } from "../social/achievementTracks";
import { trackCopy, trackTitle, trackLevel, trackNext } from "../i18n/achievementTracks";
import { achievementArtwork } from "../social/achievementArtwork";
import { deriveProgression } from "../progression/engine";
import { LeagueEmblem } from "./LeagueEmblem";

/** One illustration evolves in place; locked artwork exposes only its silhouette. */
export function AchievementIcon({
  item,
  size = 64,
}: {
  item: Pick<AchievementTrack, "id" | "level" | "oneTime">;
  size?: number;
}) {
  const { C, s } = useTheme();
  const unlocked = item.level > 0;
  const artwork = achievementArtwork(item.id, !unlocked);
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {artwork ? (
        <Image
          source={artwork}
          tintColor={unlocked ? undefined : C.lineStrong}
          contentFit="contain"
          accessible={false}
          style={{ width: size, height: size }}
        />
      ) : null}
      {unlocked && !item.oneTime ? (
        <View
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            minWidth: 28,
            minHeight: 24,
            paddingHorizontal: 6,
            borderRadius: 8,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: C.green,
          }}
        >
          <Text
            style={[
              s.small,
              { color: C.onPrimary, fontFamily: systemFontFamily, fontWeight: "600" },
            ]}
          >
            {item.level}
          </Text>
        </View>
      ) : null}
      {!unlocked ? (
        <View
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            backgroundColor: C.bg,
            padding: 3,
            borderRadius: 8,
          }}
        >
          <LockKeyhole size={14} color={C.muted} />
        </View>
      ) : null}
    </View>
  );
}
// Ordering belongs to the display only; never reorder or mutate the earned ledger.
function orderTrophies(tracks: readonly AchievementTrack[]) {
  return tracks
    .map((item, index) => ({ item, index }))
    .sort((left, right) => {
      const earnedDifference = Number(right.item.level > 0) - Number(left.item.level > 0);
      if (earnedDifference) return earnedDifference;
      if (left.item.level && right.item.level) {
        const leftDate = Date.parse(left.item.current?.earnedAt ?? "") || 0;
        const rightDate = Date.parse(right.item.current?.earnedAt ?? "") || 0;
        if (leftDate !== rightDate) return rightDate - leftDate;
      }
      return left.index - right.index;
    })
    .map(({ item }) => item);
}

const TrophyBadge = memo(function TrophyBadge({
  item,
  onOpen,
}: {
  item: AchievementTrack;
  onOpen: (id: string) => void;
}) {
  const { locale } = useLocale();
  const { s, C } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${trackTitle(item, locale)}, ${trackLevel(item, locale)}, ${trackNext(item, locale)}, ${item.value}`}
      accessibilityHint={trackCopy("openDetails", locale)}
      onPress={() => onOpen(item.id)}
      style={({ pressed }) => [trophyStyles.badge, pressed && trophyStyles.pressed]}
    >
      <AchievementIcon item={item} size={80} />
      <View style={trophyStyles.badgeCopy}>
        <Text style={[s.h3, trophyStyles.centered]}>{trackTitle(item, locale)}</Text>
        <Text
          style={[
            s.small,
            trophyStyles.centered,
            { color: item.level ? C.green : C.muted },
          ]}
        >
          {trackLevel(item, locale)}
        </Text>
      </View>
    </Pressable>
  );
});

function TrophyGrid({
  tracks,
  onOpen,
}: {
  tracks: readonly AchievementTrack[];
  onOpen: (id: string) => void;
}) {
  const ordered = useMemo(() => orderTrophies(tracks), [tracks]);
  return (
    <View style={trophyStyles.grid}>
      {ordered.map((item) => (
        <TrophyBadge key={item.id} item={item} onOpen={onOpen} />
      ))}
    </View>
  );
}

/** The header opens the collection; each fixed preview badge opens its own detail. */
export function TrophyCase({
  onOpen,
  onOpenBadge,
}: {
  onOpen: () => void;
  onOpenBadge: (id: string) => void;
}) {
  const { s, C } = useTheme();
  const { locale } = useLocale();
  const awards = useAchievements();
  const [previewWidth, setPreviewWidth] = useState(0);
  const preview = useMemo(
    () => orderTrophies(awards.tracks).slice(0, 4),
    [awards.tracks],
  );
  const earnedCount = awards.tracks.filter((item) => item.level > 0).length;
  const artworkSize = previewWidth ? Math.min(72, (previewWidth - 24) / 4) : 56;
  return (
    <View style={trophyStyles.case}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${trackCopy("viewAll", locale)}, ${earnedCount}/${awards.tracks.length} ${trackCopy("unlockedCount", locale)}`}
        accessibilityHint={trackCopy("openCollection", locale)}
        onPress={onOpen}
        style={({ pressed }) => [trophyStyles.header, pressed && trophyStyles.pressed]}
      >
        <View style={trophyStyles.headerCopy}>
          <Text
            accessibilityRole="header"
            style={[s.sectionLabel, overviewStyles.heading]}
          >
            {trackCopy("trophyCase", locale)}
          </Text>
        </View>
        <View style={trophyStyles.headerActions}>
          <Text style={[s.small, trophyStyles.countText]}>
            {earnedCount}/{awards.tracks.length}
          </Text>
          <ChevronRight size={20} color={C.muted} />
        </View>
      </Pressable>
      <View
        onLayout={(event) => setPreviewWidth(event.nativeEvent.layout.width)}
        style={trophyStyles.preview}
      >
        {preview.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${trackTitle(item, locale)}, ${trackLevel(item, locale)}`}
            accessibilityHint={trackCopy("openDetails", locale)}
            onPress={() => onOpenBadge(item.id)}
            style={({ pressed }) => [
              trophyStyles.previewBadge,
              pressed && trophyStyles.pressed,
            ]}
          >
            <AchievementIcon item={item} size={artworkSize} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Names, levels and all detail taps belong in the vertically scrolling collection. */
export function AchievementCollection({ onOpen }: { onOpen: (id: string) => void }) {
  const { s, C } = useTheme();
  const { locale } = useLocale();
  const awards = useAchievements();
  const [showArchived, setShowArchived] = useState(false);
  const earnedCount = awards.tracks.filter((item) => item.level > 0).length;
  return (
    <View style={trophyStyles.collection}>
      <Text style={s.small}>
        {earnedCount}/{awards.tracks.length} {trackCopy("unlockedCount", locale)}
      </Text>
      <TrophyGrid tracks={awards.tracks} onOpen={onOpen} />
      {awards.error ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void awards.retry();
          }}
          style={trophyStyles.retry}
        >
          <Text style={s.small}>{socialCopy("awardSaveError", locale)}</Text>
        </Pressable>
      ) : null}
      {awards.archivedTracks.length ? (
        <View style={[trophyStyles.archive, { borderColor: C.line }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showArchived }}
            onPress={() => setShowArchived((value) => !value)}
            style={[s.row, trophyStyles.archiveToggle]}
          >
            <Text style={[s.h3, { flex: 1 }]}>
              {trackCopy("archived", locale)} · {awards.archivedTracks.length}
            </Text>
            <ChevronRight
              size={20}
              color={C.muted}
              style={{ transform: [{ rotate: showArchived ? "90deg" : "0deg" }] }}
            />
          </Pressable>
          {showArchived ? (
            <>
              <Text style={s.small}>{trackCopy("archivedBody", locale)}</Text>
              <TrophyGrid tracks={awards.archivedTracks} onOpen={onOpen} />
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const trophyStyles = StyleSheet.create({
  case: {
    width: "100%",
    gap: 8,
  },
  header: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  headerCopy: { flex: 1, minWidth: 144, gap: 4 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  countText: {
    fontFamily: systemFontFamily,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  preview: { flexDirection: "row", gap: 8 },
  previewBadge: {
    flex: 1,
    minWidth: 0,
    minHeight: 80,
    alignItems: "center",
    justifyContent: "center",
  },
  collection: { gap: 24 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 24 },
  badge: {
    width: "33.333333%",
    minHeight: 132,
    paddingHorizontal: 4,
    alignItems: "center",
    gap: 8,
  },
  badgeCopy: { alignSelf: "stretch", gap: 4 },
  centered: { textAlign: "center" },
  pressed: { opacity: 0.65 },
  retry: { minHeight: 48, justifyContent: "center" },
  archive: { borderTopWidth: StyleSheet.hairlineWidth, gap: 16 },
  archiveToggle: { minHeight: 48, gap: 12 },
});

export function ProfileSocial({ navigation }: { navigation: any }) {
  const { savedData: data, catalog } = useApp();
  const { s, C } = useTheme();
  const { locale } = useLocale();
  const progression = deriveProgression(data, catalog);
  const streak = useTrainingStreak();
  const social = useSocial();
  const focused = useIsFocused();
  useEffect(() => {
    if (focused && social.connection.user?.verified) social.refresh();
  }, [focused, social.connection.user?.id, social.refresh]);
  const followerCount = social.own?.followerCount ?? null;
  const followingCount = social.own?.followingCount ?? null;
  const { fontScale } = useWindowDimensions();
  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const league = social.league;
  const overview = [
    {
      key: "streak",
      Icon: Flame,
      value: `${numbers.format(streak.current)} ${socialCopy(streak.current === 1 ? "streakDay" : "streakDays", locale)}`,
      label: socialCopy("currentStreak", locale),
      onPress: () => navigation.navigate("TrainingStreak"),
    },
    {
      key: "podiums",
      Icon: Medal,
      // Only completed shared results count; demo ranks never create a podium.
      value: league ? numbers.format(league.podiumCount) : "—",
      label: socialCopy("topThreeFinishes", locale),
      onPress: () => navigation.navigate("League"),
    },
    {
      key: "league",
      Icon: Shield,
      value: league
        ? leagueTierName(leagueTierForId(league.tier) ?? "Bronze", locale)
        : "—",
      label: socialCopy("league", locale),
      onPress: () => navigation.navigate("League"),
    },
    {
      key: "xp",
      Icon: Zap,
      value: `${numbers.format(progression.xp)} XP`,
      label: socialCopy("totalXP", locale),
      onPress: () => navigation.navigate("PracticeMilestones"),
    },
  ];
  return (
    <>
      <View
        style={{
          flexDirection: fontScale > 1.3 ? "column" : "row",
          justifyContent: "center",
          gap: fontScale > 1.3 ? 12 : 0,
        }}
      >
        {(["followers", "following"] as const).map((kind) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={`${(kind === "followers" ? followerCount : followingCount) ?? "—"} ${socialCopy(kind, locale)}`}
            onPress={() => navigation.navigate("PlayerConnections", { kind })}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 56,
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Text style={s.h2}>
              {(kind === "followers" ? followerCount : followingCount) ?? "—"}
            </Text>
            <Text style={[s.sectionLabel, overviewStyles.heading]}>
              {socialCopy(kind, locale)}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={overviewStyles.section}>
        <Text accessibilityRole="header" style={[s.sectionLabel, overviewStyles.heading]}>
          {socialCopy("overview", locale)}
        </Text>
        <View style={overviewStyles.grid}>
          {overview.map(({ key, Icon, value, label, onPress }) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${value}`}
              onPress={onPress}
              style={({ pressed }) => [
                overviewStyles.stat,
                (fontScale > 1.3 || (key === "xp" && value.length > 8)) &&
                  overviewStyles.expandedStat,
                pressed && trophyStyles.pressed,
              ]}
            >
              <View style={overviewStyles.icon}>
                {key === "league" && league ? (
                  <LeagueEmblem
                    tier={leagueTierForId(league.tier) ?? "Bronze"}
                    size={32}
                  />
                ) : (
                  <Icon
                    size={24}
                    color={
                      key === "streak"
                        ? streak.current > 0
                          ? C.flare
                          : C.muted
                        : C.green
                    }
                  />
                )}
              </View>
              <View style={overviewStyles.copy}>
                <Text
                  style={[
                    s.h2,
                    overviewStyles.value,
                    {
                      color:
                        key === "streak"
                          ? streak.current > 0
                            ? C.flare
                            : C.muted
                          : C.ink,
                    },
                  ]}
                >
                  {value}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
      <TrophyCase
        onOpen={() => navigation.navigate("Achievements")}
        onOpenBadge={(id) => navigation.navigate("AchievementDetail", { id })}
      />
    </>
  );
}

export const overviewStyles = StyleSheet.create({
  heading: { fontWeight: "700" },
  section: { gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 8 },
  stat: {
    flexBasis: "45%",
    flexGrow: 1,
    minWidth: 0,
    minHeight: 48,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  expandedStat: { flexBasis: "100%" },
  icon: { width: 32, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, minWidth: 0 },
  value: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 20,
    lineHeight: 26,
    fontVariant: ["tabular-nums"],
  },
});
