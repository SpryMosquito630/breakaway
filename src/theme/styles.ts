import { StyleSheet } from "react-native";
import { Palette } from "./palette";
import { systemFontFamily, systemTypography } from "./typography";
export function createStyles(C: Palette) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: C.bg },
    content: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 24,
      gap: 24,
    },
    h1: {
      ...systemTypography.title,
      color: C.ink,
    },
    h2: {
      ...systemTypography.heading,
      color: C.ink,
    },
    h3: {
      ...systemTypography.rowTitle,
      color: C.ink,
    },
    body: {
      ...systemTypography.body,
      color: C.muted,
    },
    small: {
      ...systemTypography.metadata,
      color: C.muted,
    },
    sectionLabel: {
      ...systemTypography.sectionLabel,
      color: C.muted,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    stack: { gap: 12 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    card: {
      padding: 16,
      borderRadius: 16,
      backgroundColor: C.white,
      borderWidth: 1,
      borderColor: C.line,
      gap: 12,
    },
    group: {
      borderRadius: 16,
      backgroundColor: C.white,
      borderWidth: 1,
      borderColor: C.line,
      overflow: "hidden",
    },
    note: { padding: 16, borderRadius: 16, backgroundColor: C.soft },
    input: {
      minHeight: 52,
      borderRadius: 12,
      paddingHorizontal: 16,
      color: C.ink,
      backgroundColor: C.white,
      fontFamily: systemFontFamily,
      fontWeight: "400",
      fontSize: 16,
      borderWidth: 1,
      borderColor: C.lineStrong,
    },
    rule: { height: 1, backgroundColor: C.line },
    white: { color: C.onPrimary },
    stat: {
      fontFamily: "IBMPlexMono_500Medium",
      fontSize: 30,
      lineHeight: 40,
      color: C.ink,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      gap: 8,
      borderTopWidth: 1,
      borderColor: C.line,
      backgroundColor: C.bg,
    },
  });
}
