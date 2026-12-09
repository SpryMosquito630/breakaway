import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { Pencil, UserRound } from "lucide-react-native";
import { Image } from "expo-image";
import { profilePhotoStore, useProfilePhoto } from "../profilePhoto/store";
import { profilePhotoCopy } from "../i18n/profilePhoto";
import { AppAlert } from "../utils/alerts";
import { useIsFocused } from "@react-navigation/native";
import { useApp } from "../state/AppState";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { positionLabel } from "../i18n/domainLabels";
import {
  progressTemplate,
  progressText,
  skillNames,
  skillShortNames,
} from "../i18n/progressCopy";
import {
  playerCardStatus,
  playerCardStartingLabel,
  playerCardOverallLabel,
} from "../i18n/playerCard";
import { playerCardRatings } from "../domain/playerCardRatings";
import { skillProfile } from "../domain/skillProfile";
import type { AssessmentSkill } from "../domain/assessments";
import { deriveProgression } from "../progression/engine";
import { haptic } from "../utils/haptics";
import { SkillHistorySheet } from "./SkillHistorySheet";

// This collectible frame is intentionally separate from the onboarding shield.
// Untested stats start at 50 for display; practice XP supplies only the level.
export function ProgressPlayerCard({
  onAssess,
}: {
  onAssess: (skill: AssessmentSkill) => void;
}) {
  const { data, catalog } = useApp();
  const photo = useProfilePhoto();
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  useEffect(() => () => profilePhotoStore.cancelPending(), []);
  const { C } = useTheme();
  const { text, locale } = useLocale();
  const { fontScale, width } = useWindowDimensions();
  const focused = useIsFocused();
  const [selected, setSelected] = useState<AssessmentSkill | null>(null);
  useEffect(() => {
    if (!focused) {
      setSelected(null);
      profilePhotoStore.cancelPending();
    }
  }, [focused]);
  const ratings = skillProfile(false, data.assessments);
  const card = playerCardRatings(ratings);
  const progression = deriveProgression(data, catalog);
  const name = data.onboardingAnswers?.name?.trim();
  const initials = name
    ?.split(/\s+/u)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("");
  const large = fontScale > 1.3;
  const scale = Math.min(width - 40, 420) / 378;
  const styles = useMemo(() => createStyles(scale, large), [scale, large]);
  const position = data.profile.position
    ? positionLabel(data.profile.position, locale)
    : text("Position not set");
  const editLabel = profilePhotoCopy("change", locale);
  async function choosePhoto() {
    haptic("selection");
    if (photo.error === "read") await profilePhotoStore.load();
    else await profilePhotoStore.choose();
    const error = profilePhotoStore.getSnapshot().error;
    if (error)
      AppAlert.alert(profilePhotoCopy("title", locale), profilePhotoCopy(error, locale));
  }
  const muted = "#A0A2AC";
  const ink = "#FFFFFF";
  const accent = "#58D544";
  return (
    <>
      <View style={styles.card}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 378 424"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          {...(Platform.OS === "web"
            ? { "aria-hidden": true }
            : {
                accessibilityElementsHidden: true,
                importantForAccessibility: "no-hide-descendants" as const,
              })}
        >
          <Defs>
            <LinearGradient id="cardForest" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#0A3318" />
              <Stop offset="0.36" stopColor="#050A07" />
              <Stop offset="1" stopColor="#030508" />
            </LinearGradient>
            <LinearGradient id="cardEdge" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#287B31" />
              <Stop offset="0.48" stopColor="#246B30" />
              <Stop offset="1" stopColor="#20582C" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="378" height="424" rx="20" fill="url(#cardForest)" />
          <Path
            d="M-90 424 L150 0 L200 0 L-40 424 Z M10 424 L250 0 L300 0 L60 424 Z M110 424 L350 0 L400 0 L160 424 Z M210 424 L450 0 L500 0 L260 424 Z M310 424 L550 0 L600 0 L360 424 Z"
            fill="#010504"
            opacity={0.28}
          />
          <Rect
            x="0.75"
            y="0.75"
            width="376.5"
            height="422.5"
            rx="19.25"
            fill="none"
            stroke="url(#cardEdge)"
            strokeWidth="2"
          />
          <Rect
            x="2.5"
            y="2.5"
            width="373"
            height="419"
            rx="17.5"
            fill="none"
            stroke="#7BA767"
            strokeOpacity={0.06}
          />
        </Svg>
        <View style={styles.top}>
          <View style={{ flex: 1, gap: 0 }}>
            <Text
              accessibilityLabel={
                playerCardOverallLabel(card.overall, card.starting, locale) +
                ". " +
                playerCardStatus(card.tested, locale)
              }
              style={[styles.overall, { color: ink }]}
            >
              {card.overall}
            </Text>
            <Text style={[styles.overallLabel, { color: muted }]}>
              {locale === "es" ? "GENERAL" : "OVERALL"}
            </Text>
          </View>
          <View
            accessible
            accessibilityLabel={`${locale === "es" ? "Nivel de práctica" : "Practice level"} ${progression.level}`}
            style={styles.level}
          >
            <Svg
              width={22}
              height={25}
              viewBox="0 0 22 25"
              {...(Platform.OS === "web"
                ? { "aria-hidden": true }
                : { accessibilityElementsHidden: true })}
            >
              <Path
                d="M11 2 L19 5 L19 14 L11 22 L3 14 L3 5 Z"
                fill={accent}
                opacity={0.92}
              />
              <Path d="M11 4 L17 6.2 L17 13.2 L11 19.5 Z" fill="#0A2010" />
            </Svg>
            <Text style={[styles.levelLabel, { color: muted }]}>
              {locale === "es" ? "NIV" : "LVL"} {progression.level}
            </Text>
          </View>
        </View>
        <View style={styles.identity}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={editLabel}
            accessibilityState={{
              disabled: !photo.ready || photo.busy,
              busy: photo.busy,
            }}
            disabled={!photo.ready || photo.busy}
            onPress={() => {
              void choosePhoto();
            }}
            style={({ pressed }) => [
              styles.avatar,
              { borderColor: accent, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.photoMask}>
              {photo.photo && failedPhoto !== photo.photo.id ? (
                <Image
                  source={{ uri: photo.photo.uri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  allowDownscaling
                  cachePolicy="none"
                  accessibilityLabel={profilePhotoCopy("title", locale)}
                  onError={() => setFailedPhoto(photo.photo?.id ?? null)}
                />
              ) : initials ? (
                <Text style={[styles.initials, { color: ink }]}>{initials}</Text>
              ) : (
                <UserRound size={52} strokeWidth={1.25} color={muted} />
              )}
            </View>
            <View style={[styles.edit, { borderColor: C.lineStrong }]}>
              {photo.busy ? (
                <ActivityIndicator size="small" color={ink} />
              ) : (
                <Pencil size={17} strokeWidth={1.5} color={ink} />
              )}
            </View>
          </Pressable>
          <Text
            accessibilityRole="header"
            accessibilityLabel={name || text("Your game")}
            numberOfLines={large ? undefined : 1}
            ellipsizeMode="tail"
            style={[styles.name, { color: ink }]}
          >
            {name || text("Your game")}
          </Text>
          <Text style={[styles.position, { color: muted }]}>{position}</Text>
        </View>
        <View style={styles.stats}>
          {card.skills.map((skill) => {
            const label = `${locale === "es" ? skillNames[skill.id] : skill.name}, ${skill.starting ? playerCardStartingLabel(skill.rating, locale) : progressTemplate("testScore", { score: skill.rating }, locale)}. ${skill.latest ? progressText("View history and retest", locale) : text("Take skill test")}`;
            return (
              <Pressable
                key={skill.id}
                accessibilityRole="button"
                accessibilityLabel={label}
                hitSlop={{
                  top: Math.max(0, (44 - 46 * scale) / 2),
                  bottom: Math.max(0, (44 - 46 * scale) / 2),
                }}
                accessibilityState={{ expanded: selected === skill.id }}
                onPress={() => {
                  haptic("selection");
                  if (skill.latest) setSelected(skill.id);
                  else onAssess(skill.id);
                }}
                style={({ pressed }) => [styles.stat, { opacity: pressed ? 0.65 : 1 }]}
              >
                <View style={styles.statTop}>
                  <Text style={[styles.statLabel, { color: muted }]}>
                    {locale === "es" ? skillShortNames[skill.id] : skill.short}
                  </Text>
                  <Text style={[styles.statValue, { color: ink }]}>{skill.rating}</Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { backgroundColor: accent, width: `${skill.rating}%` },
                    ]}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      <SkillHistorySheet
        skill={ratings.skills.find((skill) => skill.id === selected)}
        onClose={() => setSelected(null)}
        onAssess={onAssess}
      />
    </>
  );
}
const createStyles = (scale: number, large: boolean) =>
  StyleSheet.create({
    card: {
      width: "100%",
      maxWidth: 420,
      alignSelf: "center",
      height: large ? undefined : 424 * scale,
      padding: large ? 20 : 0,
      backgroundColor: "#050B08",
      borderRadius: 20 * scale,
      overflow: "hidden",
      gap: large ? 20 : 0,
    },
    top: {
      position: large ? "relative" : "absolute",
      top: large ? 0 : 19 * scale,
      left: large ? 0 : 22 * scale,
      right: large ? 0 : 17 * scale,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 16,
    },
    overall: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "700",
      fontSize: 62 * scale,
      lineHeight: 70 * scale,
      letterSpacing: -1.5 * scale,
      fontVariant: ["tabular-nums"],
    },
    overallLabel: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "600",
      fontSize: Math.max(10, 10 * scale),
      lineHeight: 18 * scale,
      letterSpacing: 1.5 * scale,
      paddingLeft: 8 * scale,
      paddingTop: 3 * scale,
    },
    level: {
      alignItems: "center",
      justifyContent: "center",
      gap: 5 * scale,
      width: 54 * scale,
      minHeight: 66 * scale,
      backgroundColor: "#050A07",
      borderRadius: 9 * scale,
    },
    levelLabel: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "700",
      fontSize: Math.max(10, 11 * scale),
      lineHeight: 15 * scale,
    },
    identity: {
      position: large ? "relative" : "absolute",
      top: large ? 0 : 92 * scale,
      left: large ? 0 : 4 * scale,
      right: 0,
      alignItems: "center",
      gap: 0,
    },
    avatar: {
      width: 118 * scale,
      height: 118 * scale,
      borderRadius: 59 * scale,
      backgroundColor: "#172019",
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 11 * scale,
    },
    photoMask: {
      width: "100%",
      height: "100%",
      borderRadius: 59 * scale,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    initials: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "700",
      fontSize: 36 * scale,
    },
    edit: {
      position: "absolute",
      width: 34 * scale,
      height: 34 * scale,
      borderRadius: 17 * scale,
      backgroundColor: "#070C09",
      borderWidth: 1,
      bottom: -1,
      right: -1,
      alignItems: "center",
      justifyContent: "center",
    },
    name: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "700",
      fontSize: 28 * scale,
      lineHeight: 33 * scale,
      textAlign: "center",
      maxWidth: "100%",
      paddingHorizontal: 20,
    },
    position: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "400",
      fontSize: Math.max(12, 16 * scale),
      lineHeight: 22 * scale,
      textAlign: "center",
    },
    stats: {
      position: large ? "relative" : "absolute",
      top: large ? 0 : 282 * scale,
      left: large ? 0 : 21 * scale,
      right: large ? 0 : 22 * scale,
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: 29 * scale,
      rowGap: 0,
    },
    stat: {
      width: large ? "100%" : 153 * scale,
      height: large ? undefined : 46 * scale,
      minHeight: large ? 52 : undefined,
      paddingVertical: 7 * scale,
      gap: 3 * scale,
    },
    statTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    statLabel: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "700",
      fontSize: Math.max(11, 12 * scale),
      lineHeight: 18 * scale,
      letterSpacing: 1.5 * scale,
    },
    statValue: {
      fontFamily: Platform.OS === "ios" ? "System" : undefined,
      fontWeight: "700",
      fontSize: Math.max(15, 18 * scale),
      lineHeight: 18 * scale,
      fontVariant: ["tabular-nums"],
    },
    track: {
      height: 6 * scale,
      backgroundColor: "#26282D",
      borderRadius: 3 * scale,
      overflow: "hidden",
    },
    fill: { height: "100%", borderRadius: 3 * scale },
  });
