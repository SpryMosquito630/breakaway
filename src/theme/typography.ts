import { Platform, type TextStyle } from "react-native";

/** Match the approved Train reference with the platform's native sans serif. */
export const systemFontFamily =
  Platform.OS === "ios"
    ? "System"
    : Platform.OS === "android"
      ? "sans-serif"
      : "system-ui";

export const systemTypography = {
  title: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.4,
  },
  heading: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0,
  },
  rowTitle: {
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 15,
    lineHeight: 22,
  },
  body: {
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontSize: 15,
    lineHeight: 24,
  },
  metadata: {
    fontFamily: systemFontFamily,
    fontWeight: "400",
    fontSize: 13,
    lineHeight: 20,
  },
  sectionLabel: {
    fontFamily: systemFontFamily,
    fontWeight: "600",
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  control: {
    fontFamily: systemFontFamily,
    fontWeight: "500",
  },
} satisfies Record<string, TextStyle>;
