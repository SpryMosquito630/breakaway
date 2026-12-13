import { ScrollView, StyleSheet, View } from "react-native";
import { useLocale } from "../i18n/LocaleProvider";
import { coachLoadingLabel } from "../i18n/coachLoading";
import { useTheme } from "../theme/ThemeProvider";

/** Eager, static conversation placeholders while the Coach module loads. */
export function CoachLoadingSkeleton() {
  const { C } = useTheme();
  const { locale } = useLocale();
  const bone = { backgroundColor: C.line };
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={coachLoadingLabel(locale)}
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={[styles.screen, { backgroundColor: C.bg }]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden={true}
        style={styles.screen}
      >
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.identity, bone]} />
          <View style={styles.welcome}>
            <View style={[styles.opening, bone]} />
            <View style={styles.suggestions}>
              <View style={[styles.suggestion, { borderColor: C.lineStrong }]}>
                <View style={[styles.firstQuestion, bone]} />
              </View>
              <View style={[styles.suggestion, { borderColor: C.lineStrong }]}>
                <View style={[styles.secondQuestion, bone]} />
              </View>
            </View>
          </View>
        </ScrollView>
        <View style={styles.composerArea}>
          <View
            style={[
              styles.composer,
              { backgroundColor: C.white, borderColor: C.lineStrong },
            ]}
          >
            <View style={[styles.draft, bone]} />
            <View style={[styles.send, { backgroundColor: C.soft }]} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    gap: 24,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  identity: { width: "42%", maxWidth: 180, height: 12, borderRadius: 4 },
  welcome: { gap: 16 },
  opening: { width: "76%", maxWidth: 300, height: 18, borderRadius: 4 },
  suggestions: { gap: 8 },
  suggestion: { minHeight: 48, justifyContent: "center", borderBottomWidth: 1 },
  firstQuestion: { width: "78%", maxWidth: 320, height: 16, borderRadius: 4 },
  secondQuestion: { width: "60%", maxWidth: 260, height: 16, borderRadius: 4 },
  composerArea: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  composer: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: 4,
    paddingLeft: 12,
    borderWidth: 1,
    borderRadius: 16,
  },
  draft: { width: "48%", height: 16, borderRadius: 4 },
  send: { width: 48, height: 48, borderRadius: 12 },
});
