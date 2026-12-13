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
import Svg, { Path } from "react-native-svg";
import { PlayerCardFrame } from "./PlayerCardFrame";
import { Pencil } from "lucide-react-native";
import { Image } from "expo-image";
import { PlayerAvatar } from "./PlayerAvatar";
import { SocialAvatar } from "./SocialAvatar";
import { AvatarEditorSheet } from "./AvatarEditorSheet";
import { playerAvatarStore } from "../avatar/store";
import { useSocial } from "../social/SocialProvider";
import type { AvatarPreset } from "../avatar/preset";
import { profilePhotoStore, useProfilePhoto } from "../profilePhoto/store";
import { profilePhotoCopy } from "../i18n/profilePhoto";
import { AppAlert } from "../utils/alerts";
import { useIsFocused } from "@react-navigation/native";
import { useApp } from "../state/AppState";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { useLocale } from "../i18n/LocaleProvider";
import { positionLabel } from "../i18n/domainLabels";
import { skillNames, skillShortNames } from "../i18n/progressCopy";
import { playerCardStartingLabel, playerCardOverallLabel } from "../i18n/playerCard";
import { playerCardRatings } from "../domain/playerCardRatings";
import { skillProfile } from "../domain/skillProfile";
import { deriveProgression } from "../progression/engine";
import { haptic } from "../utils/haptics";

// This collectible frame is intentionally separate from the onboarding shield.
// Untested stats use the saved starting overall; practice XP supplies only the level.
export function ProgressPlayerCard() {
  const { data, catalog } = useApp();
  const photo = useProfilePhoto();
  const avatar = playerAvatarStore.useStore();
  const social = useSocial();
  const avatarOwner = social.connection.user?.verified ? social.connection.user.id : null;
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  useEffect(() => () => profilePhotoStore.cancelPending(), []);
  const { C } = useTheme();
  const { text, locale } = useLocale();
  const { fontScale, width } = useWindowDimensions();
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) {
      setEditingAvatar(false);
      profilePhotoStore.cancelPending();
    }
  }, [focused]);
  const ratings = skillProfile(false, data.assessments);
  const card = playerCardRatings(
    ratings,
    data.profile.startingOverall,
    data.profile.startingStats,
  );
  const progression = deriveProgression(data, catalog);
  const name = data.onboardingAnswers?.name?.trim();
  const large = fontScale > 1.3;
  const scale = Math.min(width - 40, 420) / 378;
  const styles = useMemo(() => createPlayerCardStyles(scale, large), [scale, large]);
  const position = data.profile.position
    ? positionLabel(data.profile.position, locale)
    : text("Position not set");
  const editLabel = locale === "es" ? "Editar avatar" : "Edit avatar";
  async function choosePhoto() {
    haptic("selection");
    if (playerAvatarStore.getSnapshot().error && !(await avatar.retry())) return false;
    const previousPhoto = profilePhotoStore.getSnapshot().photo?.id;
    if (photo.error === "read") await profilePhotoStore.load();
    else await profilePhotoStore.choose();
    const error = profilePhotoStore.getSnapshot().error;
    if (error)
      AppAlert.alert(profilePhotoCopy("title", locale), profilePhotoCopy(error, locale));
    const nextPhoto = profilePhotoStore.getSnapshot().photo;
    if (error) return false;
    if (!nextPhoto || nextPhoto.id === previousPhoto) return null;
    return avatar.update((saved) => ({
      ...saved,
      mode: "photo",
      chosen: true,
      owner: avatarOwner,
    }));
  }
  const saveAvatar = async (preset: AvatarPreset) => {
    if (playerAvatarStore.getSnapshot().error && !(await avatar.retry())) return false;
    return avatar.update(() => ({
      version: 1,
      preset,
      mode: "avatar",
      chosen: true,
      owner: avatarOwner,
    }));
  };
  const usePhoto = async () => {
    if (playerAvatarStore.getSnapshot().error && !(await avatar.retry())) return false;
    return avatar.update((saved) => ({
      ...saved,
      mode: "photo",
      chosen: true,
      owner: avatarOwner,
    }));
  };
  const muted = "#A0A2AC";
  const ink = "#FFFFFF";
  const accent = "#58D544";
  return (
    <>
      <View style={styles.card}>
        <PlayerCardFrame />
        <View style={styles.top}>
          <View style={{ gap: 0 }}>
            <Text
              accessibilityLabel={playerCardOverallLabel(
                card.overall,
                card.starting,
                locale,
              )}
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
              disabled: !photo.ready || photo.busy || !avatar.ready || avatar.resetting,
              busy: photo.busy,
            }}
            disabled={!photo.ready || photo.busy || !avatar.ready || avatar.resetting}
            onPress={() => {
              haptic("selection");
              setEditingAvatar(true);
            }}
            style={({ pressed }) => [
              styles.avatar,
              { borderColor: accent, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.photoMask}>
              {photo.photo &&
              (avatar.data.mode === "photo" || !avatar.data.chosen) &&
              failedPhoto !== photo.photo.id ? (
                <Image
                  source={{ uri: photo.photo.uri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  allowDownscaling
                  cachePolicy="none"
                  accessibilityLabel={profilePhotoCopy("title", locale)}
                  onError={() => setFailedPhoto(photo.photo?.id ?? null)}
                />
              ) : avatar.data.chosen && avatar.data.mode === "avatar" ? (
                <PlayerAvatar preset={avatar.data.preset} size={118 * scale} />
              ) : (
                <SocialAvatar name={name || text("Your game")} size={118 * scale} />
              )}
            </View>
            <View style={[styles.edit, { borderColor: C.lineStrong }]}>
              {photo.busy ? (
                <ActivityIndicator size="small" color={ink} />
              ) : (
                <>
                  <Pencil size={12} strokeWidth={1.5} color={ink} />
                  <Text
                    style={{
                      color: ink,
                      fontFamily: systemFontFamily,
                      fontWeight: "600",
                      fontSize: 11,
                    }}
                  >
                    {editLabel}
                  </Text>
                </>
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
            const label = `${locale === "es" ? skillNames[skill.id] : skill.name}, ${skill.starting ? playerCardStartingLabel(skill.rating, locale) : `${locale === "es" ? "Puntuación" : "Rating"} ${skill.rating}`}`;
            return (
              <View
                key={skill.id}
                accessible
                accessibilityLabel={label}
                style={styles.stat}
              >
                <View style={styles.statTop}>
                  <Text style={[styles.statLabel, { color: muted }]}>
                    {locale === "es" ? skillShortNames[skill.id] : skill.short}
                  </Text>
                  <View style={styles.statAction}>
                    <Text style={[styles.statValue, { color: ink }]}>{skill.rating}</Text>
                  </View>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${skill.rating}%` },
                      skill.starting ? styles.startingFill : { backgroundColor: accent },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>
      {social.avatarPublicationError ? (
        <Pressable
          accessibilityRole="button"
          onPress={social.refresh}
          style={{ minHeight: 48, justifyContent: "center" }}
        >
          <Text style={{ color: C.ink, fontFamily: systemFontFamily, fontSize: 14 }}>
            {locale === "es"
              ? "Avatar guardado aquí. No se pudo compartir. Reintentar"
              : "Avatar saved here. Couldn’t share. Try again"}
          </Text>
        </Pressable>
      ) : null}
      {editingAvatar ? (
        <AvatarEditorSheet
          initial={avatar.data.preset}
          onClose={() => setEditingAvatar(false)}
          onSave={saveAvatar}
          onChoosePhoto={choosePhoto}
          onUsePhoto={usePhoto}
          hasPhoto={!!photo.photo}
          photoBusy={photo.busy}
        />
      ) : null}
    </>
  );
}
export const createPlayerCardStyles = (scale: number, large: boolean) =>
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
      gap: 8 * scale,
    },
    overall: {
      fontFamily: systemFontFamily,
      fontWeight: "700",
      fontSize: 62 * scale,
      lineHeight: 70 * scale,
      letterSpacing: -1.5 * scale,
      fontVariant: ["tabular-nums"],
    },
    overallLabel: {
      fontFamily: systemFontFamily,
      fontWeight: "600",
      fontSize: Math.max(10, 10 * scale),
      lineHeight: 18 * scale,
      letterSpacing: 1.5 * scale,
      paddingLeft: 8 * scale,
      paddingTop: 3 * scale,
    },
    coverage: {
      flex: large ? undefined : 1,
      minWidth: 0,
      marginTop: large ? 0 : 18 * scale,
      fontFamily: systemFontFamily,
      fontWeight: "400",
      fontSize: Math.max(11, 11 * scale),
      lineHeight: Math.max(16, 16 * scale),
      textAlign: "center",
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
      fontFamily: systemFontFamily,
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
      fontFamily: systemFontFamily,
      fontWeight: "700",
      fontSize: 36 * scale,
    },
    edit: {
      position: "absolute",
      minHeight: 28,
      paddingHorizontal: 8,
      flexDirection: "row",
      gap: 4,
      borderRadius: 14,
      backgroundColor: "#070C09",
      borderWidth: 1,
      bottom: -1,
      right: -1,
      alignItems: "center",
      justifyContent: "center",
    },
    name: {
      fontFamily: systemFontFamily,
      fontWeight: "700",
      fontSize: 28 * scale,
      lineHeight: 33 * scale,
      textAlign: "center",
      maxWidth: "100%",
      paddingHorizontal: 20,
    },
    position: {
      fontFamily: systemFontFamily,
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
      flexShrink: 1,
      fontFamily: systemFontFamily,
      fontWeight: "600",
      fontSize: Math.max(11, 12 * scale),
      lineHeight: 18 * scale,
      letterSpacing: 1.5 * scale,
    },
    statValue: {
      fontFamily: systemFontFamily,
      fontWeight: "700",
      fontSize: Math.max(15, 18 * scale),
      lineHeight: 18 * scale,
      fontVariant: ["tabular-nums"],
    },
    statAction: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4 * scale,
    },
    track: {
      height: 6 * scale,
      backgroundColor: "#26282D",
      borderRadius: 3 * scale,
      overflow: "hidden",
    },
    fill: { height: "100%", borderRadius: 3 * scale },
    startingFill: { backgroundColor: "#58D544" },
  });
