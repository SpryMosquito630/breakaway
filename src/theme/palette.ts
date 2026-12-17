import tokens from "./tokens.json";
export type ThemeMode = "system" | "light" | "dark";
export type ThemeName = "light" | "dark";
/** A fresh install shares onboarding's forest appearance; explicit choices win. */
export function restoreThemeMode(stored: string | null): ThemeMode {
  return stored === "light" || stored === "system" || stored === "dark" ? stored : "dark";
}
function token(name: string, theme: ThemeName): string {
  const found = tokens.color.tokens.find((t) => t.name === name);
  if (!found) throw Error(`Missing color token ${name}`);
  return found.value[theme];
}
/** A softer Train date accent, derived only from the existing brand and text colors. */
function trainingDateColor(pitch: string, muted: string): string {
  return `#${[1, 3, 5]
    .map((offset) =>
      Math.round(
        parseInt(pitch.slice(offset, offset + 2), 16) * 0.4 +
          parseInt(muted.slice(offset, offset + 2), 16) * 0.6,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
export function getPalette(theme: ThemeName) {
  const t = (name: string) => token(name, theme);
  return {
    bg: t("surface"),
    white: t("surface-raised"),
    ink: t("ink"),
    muted: t("ink-muted"),
    green: t("pitch"),
    trainingDate: trainingDateColor(t("pitch"), t("ink-muted")),
    deep: t("pitch-deep"),
    lime: t("volt"),
    soft: t("surface-sunken"),
    pitchSoft: t("pitch-soft"),
    line: t("line"),
    lineStrong: t("line-strong"),
    danger: t("danger"),
    flare: t("flare"),
    onFlare: t("on-flare"),
    focus: t("focus"),
    success: t("success"),
    warning: t("warning"),
    info: t("info"),
    onPrimary: t("on-pitch"),
    onLime: t("on-volt"),
    onDeep: token("on-pitch", "light"),
    onDanger: t("on-pitch"),
  };
}
export type Palette = ReturnType<typeof getPalette>;
export const palette = getPalette("light");
