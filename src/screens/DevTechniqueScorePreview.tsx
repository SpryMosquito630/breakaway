import { useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { TechniqueScoreReveal } from "../components/TechniqueScoreReveal";
import { Button, Page, useTheme } from "../components/ui";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useLocale } from "../i18n/LocaleProvider";

const sampleScores = [0, 50, 82, 100];

/** Memory-only samples: no video analysis, credits, account or player-state writes. */
export function DevTechniqueScorePreview() {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const [score, setScore] = useState(82);
  const [visible, setVisible] = useState(true);
  if (!__DEV__) return null;
  return (
    <Page>
      {visible && focused ? (
        <TechniqueScoreReveal
          score={score}
          reducedMotion={reducedMotion}
          onComplete={() => setVisible(false)}
        />
      ) : null}
      <Text style={s.body}>
        {locale === "es"
          ? "Solo puntuaciones de ejemplo. No se suben videos ni se usan créditos de análisis."
          : "Sample scores only. No video upload or analysis credits used."}
      </Text>
      <Text accessibilityRole="header" style={s.h3}>
        {locale === "es" ? "Puntuación de ejemplo" : "Sample score"}
      </Text>
      <View style={styles.scores} accessibilityRole="radiogroup">
        {sampleScores.map((sample) => (
          <Pressable
            key={sample}
            accessibilityRole="radio"
            accessibilityLabel={
              locale === "es" ? `${sample} de 100` : `${sample} out of 100`
            }
            accessibilityState={{ checked: score === sample }}
            onPress={() => setScore(sample)}
            style={({ pressed }) => [
              styles.score,
              {
                backgroundColor: score === sample ? C.pitchSoft : C.bg,
                borderColor: score === sample ? C.green : C.line,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[s.h3, styles.reading]}>{sample}</Text>
            <Text style={s.small}>/100</Text>
          </Pressable>
        ))}
      </View>
      <Button
        label={locale === "es" ? "Repetir animación" : "Replay animation"}
        icon={RotateCcw}
        onPress={() => setVisible(true)}
        kind="lime"
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  scores: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  score: {
    flexBasis: "45%",
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 88,
    paddingHorizontal: 12,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  reading: { fontVariant: ["tabular-nums"] },
});
