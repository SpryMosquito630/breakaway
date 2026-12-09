import { StyleSheet, Text, View } from "react-native";
import { useLocale } from "../i18n/LocaleProvider";
import { OnboardingHeading } from "./OnboardingHeading";

/** Qualitative product explanation, with no invented baseline or growth forecast. */
export function OnboardingComparison({
  kind,
  focused,
  reducedMotion,
}: {
  kind: "bars" | "journey";
  focused: boolean;
  reducedMotion: boolean;
}) {
  const { locale } = useLocale();
  const spanish = locale === "es";
  const rows =
    kind === "bars"
      ? [
          [
            spanish ? "Enfoque" : "Focus",
            spanish ? "Elige tu objetivo" : "Choose your focus",
          ],
          [
            spanish ? "Ejercicios" : "Drills",
            spanish ? "Según tu espacio y material" : "For your space and equipment",
          ],
          [
            spanish ? "Rutina" : "Routine",
            spanish ? "Tus días y duración" : "Your days and session length",
          ],
        ]
      : [
          [
            spanish ? "Planifica" : "Plan",
            spanish ? "Elige tus días" : "Choose your days",
          ],
          [
            spanish ? "Practica" : "Practice",
            spanish ? "Sigue los ejercicios" : "Follow the drills",
          ],
          [
            spanish ? "Revisa" : "Review",
            spanish ? "Consulta tus sesiones guardadas" : "See your saved sessions",
          ],
        ];
  return (
    <View style={styles.page}>
      <OnboardingHeading
        text={
          kind === "bars"
            ? spanish
              ? "Tu plan de entrenamiento"
              : "Your training plan"
            : spanish
              ? "Tu rutina semanal"
              : "Your weekly routine"
        }
        focused={focused}
        reducedMotion={reducedMotion}
        style={styles.heading}
      />
      <View style={styles.routine}>
        {rows.map(([label, detail], index) => (
          <View key={label} style={[styles.row, index > 0 && styles.divider]}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.detail}>{detail}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 16, gap: 16, flex: 1, justifyContent: "center", paddingBottom: 24 },
  heading: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
    color: "#F7FAF2",
  },
  routine: { marginTop: 16 },
  row: { paddingVertical: 20, gap: 8 },
  divider: { borderTopWidth: 1, borderTopColor: "#FFFFFF15" },
  label: {
    fontFamily: "Archivo_500Medium",
    color: "#F7FAF2",
    fontSize: 18,
    lineHeight: 24,
  },
  detail: {
    fontFamily: "Archivo_400Regular",
    color: "#ADB7A8",
    fontSize: 15,
    lineHeight: 22,
  },
});
