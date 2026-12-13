import React from "react";
import Svg, { Circle, Path } from "react-native-svg";

export function CompletionStatSpark({
  size = 17,
  color,
}: {
  size?: number;
  color: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessible={false}
      aria-hidden
      focusable={false}
    >
      <Path
        d="M12 0C14 7 17 10 24 12C17 14 14 17 12 24C10 17 7 14 0 12C7 10 10 7 12 0Z"
        fill={color}
      />
    </Svg>
  );
}

/** Small, two-tone result symbols; the containing result announces its value. */
export function CompletionStatIcon({
  kind,
  size = 24,
  color,
  tone,
}: {
  kind: "flash" | "locate" | "time";
  size?: number;
  color: string;
  tone: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      accessible={false}
      aria-hidden
      focusable={false}
    >
      {kind === "flash" ? (
        <>
          <Path
            d="M18.3 1.7c.7-1 2.2-.4 2.1.8l-.9 10 7.2 1.7c1.1.3 1.5 1.5.8 2.4L14.1 30.7c-.8.9-2.3.2-2.1-1l1.2-10-8-1.8c-1.1-.3-1.5-1.6-.8-2.5Z"
            fill={color || "#F8C709"}
          />
          <Path
            d="M18.3 1.7c.7-1 2.2-.4 2.1.8l-.9 10-5.8 6.9-8.5-1.9c-1.1-.3-1.5-1.6-.8-2.5Z"
            fill={tone}
          />
        </>
      ) : kind === "locate" ? (
        <>
          <Circle cx={14.7} cy={17.1} r={13.8} fill={color || "#8DDF33"} />
          <Circle cx={14.7} cy={17.1} r={10.8} fill={tone} />
          <Circle cx={14.7} cy={17.1} r={7.8} fill={color || "#8DDF33"} />
          <Circle cx={14.7} cy={17.1} r={4.9} fill={tone} />
          <Path
            d="M15 17 26.4 5.6"
            stroke={color}
            strokeWidth={3.4}
            strokeLinecap="round"
          />
          <Path d="m21.3 6.3 6.5-5.2.2 5.4 3.8 3.5-7.2 2.4Z" fill={color} />
        </>
      ) : (
        <>
          <Circle cx={16} cy={16} r={14} fill={color || "#4BC0F5"} />
          <Circle cx={16} cy={16} r={10} fill={tone} />
          <Path
            d="M16 9.8v6.6l5.3 2.8"
            fill="none"
            stroke={color || "#4BC0F5"}
            strokeWidth={3.1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Svg>
  );
}
