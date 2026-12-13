import { memo } from "react";
import Svg, { Circle, G, Path } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";

type FigurePose =
  | "touch"
  | "sole"
  | "turn"
  | "pass"
  | "carry"
  | "receive"
  | "keeper"
  | "defend"
  | "warmup";

/** Broad pose families only: these small row drawings are not instructions. */
function figurePose(drillId: string): FigurePose {
  if (/^warm-?up$/.test(drillId)) return "warmup";
  if (drillId.startsWith("keeper-")) return "keeper";
  if (drillId.startsWith("defend-")) return "defend";
  if (/(?:turn|cut|cruyff|feint|retreat)/.test(drillId)) return "turn";
  if (
    /^(?:pass-|finish-|wall|partner|gate-pass|push$)/.test(drillId) ||
    drillId === "weak-release-support"
  )
    return "pass";
  if (drillId.startsWith("receive-") || drillId === "weak-juggle-catch") return "receive";
  if (
    /^(?:sole$|toe-taps$|foundation-stop$|v-pull$|weak-roll$|weak-v$|quick-ball-step$)/.test(
      drillId,
    )
  )
    return "sole";
  if (/^(?:slalom$|gates$|carry-|dribble-|quick-|stamina-)/.test(drillId)) return "carry";
  return "touch";
}

// One head, a few open strokes and an unpatterned ball. All geometry shares
// the same quiet line weight; no equipment, badges or motion decoration.
const poses: Record<
  FigurePose,
  { head: [number, number]; body: string; ball?: [number, number] }
> = {
  touch: {
    head: [25, 10],
    body: "M25 15 L25 29 M25 19 L18 25 M25 19 L32 24 M25 29 L19 42 L15 42 M25 29 L31 39 L35 39",
    ball: [28, 43],
  },
  sole: {
    head: [24, 10],
    body: "M24 15 L24 29 M24 19 L17 25 M24 19 L31 23 M24 29 L20 43 L16 43 M24 29 L33 33 L32 39 L36 39",
    ball: [34, 43],
  },
  turn: {
    head: [27, 10],
    body: "M27 15 L24 29 M26 19 L17 22 M26 19 L31 25 M24 29 L30 42 L34 42 M24 29 L19 36 L25 40",
    ball: [17, 43],
  },
  pass: {
    head: [23, 10],
    body: "M23 15 L25 29 M24 19 L16 24 M24 19 L31 22 M25 29 L20 43 L16 43 M25 29 L33 35 L39 34",
    ball: [41, 41],
  },
  carry: {
    head: [28, 10],
    body: "M27 15 L23 28 M26 19 L18 19 L14 25 M26 19 L32 26 L37 23 M23 28 L18 36 L11 39 M23 28 L30 35 L28 43 L32 43",
    ball: [39, 43],
  },
  receive: {
    head: [24, 10],
    body: "M24 15 L25 29 M24 19 L17 24 M24 19 L31 24 M25 29 L20 43 L16 43 M25 29 L31 38 L36 39",
    ball: [40, 42],
  },
  keeper: {
    head: [25, 10],
    body: "M25 15 L25 29 M25 19 L18 23 L22 27 M25 19 L32 23 L28 27 M25 29 L18 41 L14 41 M25 29 L32 41 L36 41",
    ball: [25, 26],
  },
  defend: {
    head: [26, 12],
    body: "M26 17 L26 29 M26 21 L17 26 L12 24 M26 21 L35 26 L40 24 M26 29 L18 35 L15 43 M26 29 L34 35 L37 43",
    ball: [26, 43],
  },
  warmup: {
    head: [25, 10],
    body: "M25 15 L25 29 M25 19 L18 13 L16 7 M25 19 L32 13 L34 7 M25 29 L19 43 L15 43 M25 29 L31 43 L35 43",
  },
};

export type MinimalDrillFigureProps = {
  drillId: string;
  size?: number;
  color?: string;
};

/** Decorative static artwork; the surrounding drill row supplies its label. */
export const MinimalDrillFigure = memo(function MinimalDrillFigure({
  drillId,
  size = 52,
  color,
}: MinimalDrillFigureProps) {
  const { C } = useTheme();
  const pose = poses[figurePose(drillId)];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 52 52"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <G
        fill="none"
        stroke={color ?? C.muted}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Circle cx={pose.head[0]} cy={pose.head[1]} r={3.5} />
        <Path d={pose.body} />
        {pose.ball ? <Circle cx={pose.ball[0]} cy={pose.ball[1]} r={3.2} /> : null}
      </G>
    </Svg>
  );
});
