import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisLoadingLabel } from "../i18n/analysisLoading";
import { useTheme } from "../theme/ThemeProvider";

/** Eager, static landing placeholders while the Analyze module loads. */
export function AnalysisLoadingSkeleton() {
  const { C } = useTheme();
  const { locale } = useLocale();
  const { fontScale } = useWindowDimensions();
  const bone = { backgroundColor: C.line };
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={analysisLoadingLabel(locale)}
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
        <View style={styles.railGutter}>
          <View style={[styles.rail, { backgroundColor: C.soft }]}>
            <View style={styles.segment}>
              <View style={[styles.segmentLabel, bone]} />
            </View>
            <View style={styles.segment}>
              <View style={[styles.segmentLabel, bone]} />
            </View>
          </View>
        </View>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.intro}>
            <View style={[styles.title, bone]} />
            <View style={[styles.body, bone]} />
          </View>
          <View style={[styles.actions, fontScale > 1.25 && styles.stackedActions]}>
            <View style={[styles.action, { backgroundColor: C.pitchSoft }]} />
            <View style={[styles.action, { backgroundColor: C.soft }]} />
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  railGutter: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  rail: { flexDirection: "row", padding: 4, borderRadius: 16 },
  segment: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center" },
  segmentLabel: { width: "48%", height: 14, borderRadius: 4 },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24, gap: 20 },
  intro: { paddingTop: 12, gap: 12 },
  title: { width: "64%", maxWidth: 264, height: 24, borderRadius: 5 },
  body: { width: "88%", maxWidth: 320, height: 14, borderRadius: 4 },
  actions: { flexDirection: "row", gap: 12 },
  stackedActions: { flexDirection: "column" },
  action: { flex: 1, minHeight: 52, borderRadius: 12 },
});
