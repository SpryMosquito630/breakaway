import type { ImageSource } from "expo-image";

/** Original bespoke artwork; static requires keep native Metro assets bundled.
 * Locked rendering uses the same alpha through the caller's expo-image tintColor.
 */
const achievementArtworkSources: Readonly<Record<string, ImageSource>> = Object.freeze({
  "showing-up": require("../../assets/achievements/v3/showing-up.png"),
  "on-a-roll": require("../../assets/achievements/v3/on-a-roll.png"),
  "plan-keeper": require("../../assets/achievements/v3/plan-keeper.png"),
  "long-game": require("../../assets/achievements/v3/long-game.png"),
  "drill-finisher": require("../../assets/achievements/v3/drill-finisher.png"),
  "session-finisher": require("../../assets/achievements/v3/session-finisher.png"),
  "time-on-ball": require("../../assets/achievements/v3/time-on-ball.png"),
  explorer: require("../../assets/achievements/v3/explorer.png"),
  "both-feet": require("../../assets/achievements/v3/both-feet.png"),
  focused: require("../../assets/achievements/v3/focused.png"),
  benchmark: require("../../assets/achievements/v3/benchmark.png"),
  "personal-best": require("../../assets/achievements/v3/personal-best.png"),
  "film-student": require("../../assets/achievements/v3/film-student.png"),
  "reflective-player": require("../../assets/achievements/v3/reflective-player.png"),
  "first-connection": require("../../assets/achievements/v3/first-connection.png"),
  "training-partner": require("../../assets/achievements/v3/training-partner.png"),
  "role-safe-hands": require("../../assets/achievements/v3/role-safe-hands.png"),
  "role-keeper-footwork": require("../../assets/achievements/v3/role-keeper-footwork.png"),
  "role-distribution": require("../../assets/achievements/v3/role-distribution.png"),
  "role-shot-stopping": require("../../assets/achievements/v3/role-shot-stopping.png"),
  "role-one-on-one-defending": require("../../assets/achievements/v3/role-one-on-one-defending.png"),
  "role-reading-play": require("../../assets/achievements/v3/role-reading-play.png"),
  "role-defensive-footwork": require("../../assets/achievements/v3/role-defensive-footwork.png"),
  "role-playing-out": require("../../assets/achievements/v3/role-playing-out.png"),
  "role-recovery-movement": require("../../assets/achievements/v3/role-recovery-movement.png"),
  "role-delivery": require("../../assets/achievements/v3/role-delivery.png"),
  "role-winning-it-back": require("../../assets/achievements/v3/role-winning-it-back.png"),
  "role-first-touch": require("../../assets/achievements/v3/role-first-touch.png"),
  "role-passing": require("../../assets/achievements/v3/role-passing.png"),
  "role-turning-away": require("../../assets/achievements/v3/role-turning-away.png"),
  "role-turning": require("../../assets/achievements/v3/role-turning.png"),
  "role-ball-carrying": require("../../assets/achievements/v3/role-ball-carrying.png"),
  "role-creating-chances": require("../../assets/achievements/v3/role-creating-chances.png"),
  "role-beating-player": require("../../assets/achievements/v3/role-beating-player.png"),
  "role-finishing": require("../../assets/achievements/v3/role-finishing.png"),
  "role-close-control": require("../../assets/achievements/v3/role-close-control.png"),
  "role-one-on-one-moves": require("../../assets/achievements/v3/role-one-on-one-moves.png"),
  "role-attacking-movement": require("../../assets/achievements/v3/role-attacking-movement.png"),
  "role-two-foot-finishing": require("../../assets/achievements/v3/role-two-foot-finishing.png"),
});

export function achievementArtwork(
  trackId: string,
  _locked: boolean,
): ImageSource | null {
  return achievementArtworkSources[trackId] ?? null;
}
