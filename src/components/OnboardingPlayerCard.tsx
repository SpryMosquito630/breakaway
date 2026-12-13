import { useLocale } from "../i18n/LocaleProvider";
import { template } from "../i18n/templates";
import { playerCardStartingLabel, playerCardOverallLabel } from "../i18n/playerCard";
import { playerCardRatings } from "../domain/playerCardRatings";
import { skillNames, skillShortNames } from "../i18n/progressCopy";
import { useMemo } from "react";
import { Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { ScalePressable } from "./usePressScale";
import { snapshotStyles } from "../domain/onboardingFlow";
import type { skillProfile, ProfileSkill } from "../domain/skillProfile";

// Saved looks retain their identity; untested card stats have a display-only starting rating.
const finishes = [
  { base: "#071F1B", edge: "#7DC9A4" },
  { base: "#18210B", edge: "#B6E45C" },
  { base: "#080909", edge: "#B8A265" },
  { base: "#1C0B2D", edge: "#BE93D0" },
  { base: "#071A35", edge: "#719AD5" },
];
const outline =
  "M18 53 C52 50 89 16 121 14 C128 31 140 27 150 9 C160 27 172 31 179 14 C211 16 248 50 282 53 L282 288 L288 297 L288 327 C288 359 265 365 226 368 C193 370 170 378 150 385 C130 378 107 370 74 368 C35 365 12 359 12 327 L12 297 L18 288 Z";

export function PlayerCardFinish({ look }: { look?: string }) {
  const theme =
    finishes[snapshotStyles.indexOf(look ?? "") < 0 ? 2 : snapshotStyles.indexOf(look!)];
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 300 390"
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      {...(Platform.OS === "web"
        ? { "aria-hidden": true }
        : {
            accessibilityElementsHidden: true,
            importantForAccessibility: "no-hide-descendants" as const,
          })}
    >
      <Path d={outline} fill={theme.base} stroke={theme.edge} strokeWidth="1.5" />
    </Svg>
  );
}

export function OnboardingPlayerCard({
  name,
  position,
  look,
  ratings,
  startingRating,
  startingStats,
  size,
  onSkillPress,
}: {
  name?: string;
  position: string;
  look?: string;
  ratings: ReturnType<typeof skillProfile>;
  startingRating?: number;
  startingStats?: import("../domain/playerCardRatings").StartingStats;
  /** Scene activity is owned by the caller; the card has no automatic motion. */
  active?: boolean;
  /** Larger display in Progress; onboarding retains its reference size. */
  size?: number;
  onSkillPress?: (skill: ProfileSkill["id"]) => void;
}) {
  const { text, locale } = useLocale();
  const { width } = useWindowDimensions();
  const card = playerCardRatings(ratings, startingRating, startingStats);
  // Keep the six skill labels readable; explicit Progress sizing still takes precedence.
  const scale = Math.min(size ?? 252, width - 48) / 252;
  const styles = useMemo(() => createStyles(scale), [scale]);
  return (
    <View style={[styles.card, onSkillPress && { height: 344 * scale }]}>
      <View style={styles.face}>
        <PlayerCardFinish look={look} />
        <Text style={styles.brand}>BREAKAWAY</Text>
        <View style={styles.rating}>
          <Text
            accessibilityLabel={playerCardOverallLabel(
              card.overall,
              card.starting,
              locale,
            )}
            style={styles.overall}
          >
            {card.overall}
          </Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.position}>
            {position}
          </Text>
          <Text style={styles.ovrLabel}>{text("OVR")}</Text>
        </View>
        <View
          pointerEvents="none"
          style={styles.portrait}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Svg width="100%" height="100%" viewBox="0 0 110 124">
            <Circle cx="55" cy="34" r="21" fill="#D8D7CB" opacity=".62" />
            <Path
              d="M11 112 C11 86 30 69 55 69 C80 69 99 86 99 112 Q99 117 94 117 L16 117 Q11 117 11 112Z"
              fill="#D8D7CB"
              opacity=".62"
            />
          </Svg>
        </View>
        {onSkillPress ? (
          <Text style={styles.coverage}>
            {template("card.coverage", { count: ratings.coverage }, locale)} ·{" "}
            {ratings.coverage === 6 ? text("Tap to retest") : text("Tap a stat")}
          </Text>
        ) : null}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.name, onSkillPress && { top: 207 * scale }]}
        >
          {name?.trim() || text("Your game")}
        </Text>
        <View
          style={[
            styles.stats,
            onSkillPress && { top: 240 * scale, flexWrap: "wrap", rowGap: 4 },
          ]}
        >
          {card.skills.map((skill) => {
            const label = `${locale === "es" ? skillNames[skill.id] : skill.name}, ${skill.starting ? playerCardStartingLabel(skill.rating, locale) : template("card.rating", { rating: skill.rating }, locale)}`;
            const content = (
              <>
                <Text style={styles.statLabel}>
                  {locale === "es" ? skillShortNames[skill.id] : skill.short}
                </Text>
                <Text style={styles.statValue}>{skill.rating}</Text>
              </>
            );
            return onSkillPress ? (
              <ScalePressable
                key={skill.id}
                accessibilityRole="button"
                accessibilityLabel={`${label}. ${text("Take skill test")}`}
                onPress={() => onSkillPress(skill.id)}
                style={({ pressed }) => [
                  styles.stat,
                  {
                    width: "33.333%",
                    minWidth: 0,
                    minHeight: 48,
                    opacity: pressed ? 0.65 : 1,
                  },
                ]}
              >
                {content}
              </ScalePressable>
            ) : (
              <View key={skill.id} accessibilityLabel={label} style={styles.stat}>
                {content}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const createStyles = (scale: number) =>
  StyleSheet.create({
    card: {
      alignSelf: "center",
      width: 252 * scale,
      height: 328 * scale,
      maxWidth: "100%",
    },
    face: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },
    brand: {
      position: "absolute",
      top: 29 * scale,
      alignSelf: "center",
      fontFamily: "BarlowCondensed_800ExtraBold",
      fontSize: Math.max(12, 12 * scale),
      letterSpacing: 0,
      color: "#EEEADA",
    },
    rating: {
      position: "absolute",
      left: 25 * scale,
      top: 49 * scale,
      width: 62 * scale,
      alignItems: "flex-start",
    },
    overall: {
      fontFamily: "Archivo_600SemiBold",
      fontSize: 43 * scale,
      lineHeight: 47 * scale,
      fontVariant: ["tabular-nums"],
      letterSpacing: 0,
      color: "#FCFCF7",
    },
    ovrLabel: {
      fontFamily: "Archivo_500Medium",
      fontSize: 12,
      lineHeight: 14,
      color: "#E0DDCF",
    },
    position: {
      fontFamily: "Archivo_600SemiBold",
      fontSize: 18 * scale,
      lineHeight: 26 * scale,
      color: "#FCFCF7",
      maxWidth: 62 * scale,
    },
    portrait: {
      position: "absolute",
      top: 85 * scale,
      left: 106 * scale,
      width: 86 * scale,
      height: 96 * scale,
    },
    name: {
      position: "absolute",
      top: 222 * scale,
      left: 27 * scale,
      right: 27 * scale,
      textAlign: "center",
      fontFamily: "Archivo_600SemiBold",
      fontSize: 19 * scale,
      lineHeight: 25 * scale,
      color: "#FCFCF7",
    },
    coverage: {
      position: "absolute",
      top: 188 * scale,
      left: 25 * scale,
      right: 25 * scale,
      textAlign: "center",
      fontFamily: "Archivo_400Regular",
      fontSize: Math.max(12, 12 * scale),
      lineHeight: Math.max(16, 16 * scale),
      color: "#D2D0C5",
    },
    stats: {
      position: "absolute",
      top: 263 * scale,
      left: 25 * scale,
      right: 25 * scale,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    stat: { alignItems: "center", minWidth: 26 * scale },
    statLabel: {
      fontFamily: "Archivo_500Medium",
      fontSize: Math.max(12, 12 * scale),
      lineHeight: Math.max(14, 14 * scale),
      color: "#D2D0C5",
    },
    statValue: {
      fontFamily: "Archivo_600SemiBold",
      fontSize: 18 * scale,
      lineHeight: 22 * scale,
      fontVariant: ["tabular-nums"],
      color: "#FCFCF7",
    },
  });
