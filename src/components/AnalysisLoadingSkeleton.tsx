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
          <View style={[styles.card, { backgroundColor: C.white, borderColor: C.line }]}>
            <View style={[styles.artwork, { backgroundColor: C.soft }]} />
            <View style={styles.cardContent}>
              <View style={styles.intro}>
                <View style={[styles.title, { height: 32 * fontScale }, bone]} />
                <View style={[styles.body, { height: 24 * fontScale }, bone]} />
              </View>
              <View style={styles.actions}>
                <View
                  style={[
                    styles.action,
                    {
                      minHeight: Math.max(52, 24 * fontScale + 26),
                      backgroundColor: C.pitchSoft,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.action,
                    {
                      minHeight: Math.max(52, 24 * fontScale + 26),
                      borderColor: C.lineStrong,
                    },
                  ]}
                />
              </View>
            </View>
          </View>
          <View style={styles.tips}>
            {[0, 1, 2].map((tip) => (
              <View key={tip} style={styles.tip}>
                <View style={[styles.tipImage, bone]} />
                <View style={[styles.tipLabel, { height: 20 * fontScale }, bone]} />
              </View>
            ))}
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
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 20 },
  card: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  artwork: { width: "100%", aspectRatio: 1.6 },
  cardContent: { padding: 16, gap: 20 },
  intro: { gap: 6 },
  title: { width: "94%", borderRadius: 5 },
  body: { width: "84%", borderRadius: 4 },
  actions: { gap: 12 },
  action: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: "transparent" },
  tips: { flexDirection: "row", gap: 12, paddingVertical: 4 },
  tip: { flex: 1, minWidth: 0, alignItems: "center", gap: 8 },
  tipImage: { width: 56, height: 56, borderRadius: 12 },
  tipLabel: { width: "80%", borderRadius: 4 },
});
