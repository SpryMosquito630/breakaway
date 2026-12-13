import { useMemo } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SocialAvatar } from "./SocialAvatar";
import { PlayerCardFrame } from "./PlayerCardFrame";
import { createPlayerCardStyles } from "./ProgressPlayerCard";
import { positions } from "../domain/model";
import { profileSkills } from "../domain/skillProfile";
import { positionLabel } from "../i18n/domainLabels";
import { useLocale } from "../i18n/LocaleProvider";
import { socialCopy } from "../i18n/social";
import { skillNames, skillShortNames } from "../i18n/progressCopy";
import { playerCardOverallLabel, playerCardStartingLabel } from "../i18n/playerCard";
import type { SharedPlayerCard } from "../social/networkTypes";

/** Read-only target card: no viewer data, photo editor, tests, or inferred ratings. */
export function PublicPlayerIdentity({
  name,
  handle,
  position,
  avatarSeed,
  card = null,
  totalXp = null,
  loading = false,
  compact = false,
}: {
  name: string;
  handle: string;
  position?: string;
  avatarSeed?: string;
  card?: SharedPlayerCard | null;
  totalXp?: number | null;
  loading?: boolean;
  /** League identities have no shared ratings, level, or social handle. */
  compact?: boolean;
}) {
  const { locale } = useLocale();
  const { width, fontScale } = useWindowDimensions();
  const large = fontScale > 1.3;
  const scale = Math.min(width - 40, 420) / 378;
  const styles = useMemo(() => createPlayerCardStyles(scale, large), [scale, large]);
  const knownPosition = positions.find((value) => value === position);
  const positionText = knownPosition ? positionLabel(knownPosition, locale) : position;
  const level = totalXp === null ? "—" : Math.floor(Math.sqrt(totalXp / 100)) + 1;
  const ink = "#FFFFFF",
    muted = "#A0A2AC",
    accent = "#58D544";
  const coverage = loading
    ? socialCopy("loading", locale)
    : card
      ? null
      : socialCopy("sharedRatingsUnavailable", locale);
  return (
    <View style={[styles.card, compact && { height: undefined, padding: 24 }]}>
      <PlayerCardFrame />
      {!compact ? (
        <View style={styles.top}>
          <View style={{ gap: 0 }}>
            <Text
              accessibilityLabel={
                card
                  ? playerCardOverallLabel(card.overall, card.starting, locale)
                  : (coverage ?? undefined)
              }
              style={[styles.overall, { color: ink }]}
            >
              {card?.overall ?? "—"}
            </Text>
            <Text style={[styles.overallLabel, { color: muted }]}>
              {locale === "es" ? "GENERAL" : "OVERALL"}
            </Text>
          </View>
          {!large && coverage ? (
            <Text style={[styles.coverage, { color: muted }]}>{coverage}</Text>
          ) : null}
          <View
            accessible
            accessibilityLabel={`${locale === "es" ? "Nivel de práctica" : "Practice level"} ${level}`}
            style={styles.level}
          >
            <Svg width={22} height={25} viewBox="0 0 22 25" accessible={false}>
              <Path
                d="M11 2 L19 5 L19 14 L11 22 L3 14 L3 5 Z"
                fill={accent}
                opacity={0.92}
              />
              <Path d="M11 4 L17 6.2 L17 13.2 L11 19.5 Z" fill="#0A2010" />
            </Svg>
            <Text style={[styles.levelLabel, { color: muted }]}>
              {locale === "es" ? "NIV" : "LVL"} {level}
            </Text>
          </View>
        </View>
      ) : null}
      {!compact && large && coverage ? (
        <Text style={[styles.coverage, { color: muted }]}>{coverage}</Text>
      ) : null}
      <View
        style={[styles.identity, compact && { position: "relative", top: 0, left: 0 }]}
      >
        <View style={[styles.avatar, { borderColor: accent }]}>
          <View style={styles.photoMask}>
            <SocialAvatar name={name} avatarSeed={avatarSeed} size={118 * scale} />
          </View>
        </View>
        <Text
          accessibilityRole="header"
          numberOfLines={large ? undefined : 1}
          ellipsizeMode="tail"
          style={[styles.name, { color: ink }]}
        >
          {name}
        </Text>
        {handle || positionText ? (
          <Text
            numberOfLines={large ? undefined : 1}
            style={[styles.position, { color: muted }]}
          >
            {handle ? `@${handle}` : ""}
            {positionText ? `${handle ? " · " : ""}${positionText}` : ""}
          </Text>
        ) : null}
      </View>
      {!compact ? (
        <View style={styles.stats}>
          {profileSkills.map((skill) => {
            const shared = card?.skills.find((item) => item.id === skill.id);
            const rating = shared?.rating ?? null;
            const description =
              rating === null
                ? socialCopy("sharedRatingsUnavailable", locale)
                : shared?.starting
                  ? playerCardStartingLabel(rating, locale)
                  : `${locale === "es" ? "Puntuación" : "Rating"} ${rating}`;
            return (
              <View
                key={skill.id}
                accessible
                accessibilityLabel={`${locale === "es" ? skillNames[skill.id] : skill.name}, ${description}`}
                style={styles.stat}
              >
                <View style={styles.statTop}>
                  <Text style={[styles.statLabel, { color: muted }]}>
                    {locale === "es" ? skillShortNames[skill.id] : skill.short}
                  </Text>
                  <Text style={[styles.statValue, { color: ink }]}>{rating ?? "—"}</Text>
                </View>
                <View style={styles.track}>
                  {rating !== null ? (
                    <View
                      style={[
                        styles.fill,
                        { width: `${rating}%` },
                        shared?.starting
                          ? [styles.startingFill, { borderColor: muted }]
                          : { backgroundColor: accent },
                      ]}
                    />
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
