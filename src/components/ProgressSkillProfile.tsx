import { Text, View } from "react-native";
import { useApp } from "../state/AppState";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { progressText, skillNames } from "../i18n/progressCopy";
import { skillProfile } from "../domain/skillProfile";
import { playerCardRatings } from "../domain/playerCardRatings";

/** Read-only ratings preserve saved values and the player's setup baseline. */
export function ProgressSkillProfile() {
  const { data } = useApp();
  const { locale } = useLocale();
  const { s } = useTheme();
  const profile = playerCardRatings(
    skillProfile(false, data.assessments),
    data.profile.startingOverall,
    data.profile.startingStats,
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={s.row}>
        <Text style={s.h2}>{progressText("OVR", locale)}</Text>
        <Text style={s.h2}>{profile.overall}</Text>
      </View>
      {profile.skills.map((skill) => (
        <View key={skill.id} style={s.row}>
          <Text style={s.body}>
            {locale === "es" ? skillNames[skill.id] : skill.name}
          </Text>
          <Text style={s.body}>{skill.rating}</Text>
        </View>
      ))}
    </View>
  );
}
