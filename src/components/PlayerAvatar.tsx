import Svg, { Circle, Ellipse, Path, Rect, G } from "react-native-svg";
import {
  avatarHairStyles,
  avatarJerseyColors,
  avatarSkinColors,
  type AvatarPreset,
} from "../avatar/preset";

/** Original, flat-cut player portrait. Every shape is bundled; no remote image or ID inference. */
export function PlayerAvatar({
  preset,
  size = 118,
}: {
  preset: AvatarPreset;
  size?: number;
}) {
  const skin = avatarSkinColors[preset.skin];
  const jersey = avatarJerseyColors[preset.jersey];
  const hair = avatarHairStyles[preset.hair];
  const hairColor = "#292721";
  const trim = preset.jersey === 1 || preset.jersey === 2 ? "#244F37" : "#DFE7CC";
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160" accessible={false}>
      <Rect width="160" height="160" fill="#DEE5CE" />
      <Path d="M0 137 Q80 113 160 137 V160 H0Z" fill="#C9D5B9" />
      {hair === "long" ? (
        <Path
          d="M43 56 Q44 20 80 20 Q118 20 118 61 L122 125 Q102 139 80 126 Q55 139 36 124Z"
          fill={hairColor}
        />
      ) : null}
      {hair === "bun" ? <Circle cx="84" cy="24" r="17" fill={hairColor} /> : null}
      <Path
        d="M23 160 L28 132 Q32 117 58 111 L102 111 Q128 117 132 132 L137 160Z"
        fill={jersey}
      />
      <Path
        d="M31 128 L44 123 L39 160 H23Z M129 128 L116 123 L121 160 H137Z"
        fill={trim}
        opacity={0.52}
      />
      <Path d="M66 91 V112 Q80 129 94 112 V91Z" fill={skin} />
      <Path d="M66 94 Q80 106 94 94 V103 Q80 116 66 105Z" fill="#38251D" opacity={0.13} />
      <Path d="M60 111 Q80 135 100 111 L105 114 Q81 148 55 114Z" fill={trim} />
      <Ellipse cx="47" cy="70" rx="8" ry="12" fill={skin} />
      <Ellipse cx="113" cy="70" rx="8" ry="12" fill={skin} />
      <Path
        d="M47 51 Q47 28 80 28 Q113 28 113 51 L111 78 Q108 105 80 109 Q52 105 49 78Z"
        fill={skin}
      />
      {hair === "crop" ? (
        <Path
          d="M46 65 L44 47 Q47 24 80 24 Q111 24 116 47 L113 65 L104 48 Q81 56 55 47 L53 65Z"
          fill={hairColor}
        />
      ) : null}
      {hair === "sweep" ? (
        <Path
          d="M46 66 Q39 48 48 35 Q60 15 94 24 Q118 27 117 48 L110 66 L103 44 Q81 61 54 53 L53 66Z"
          fill={hairColor}
        />
      ) : null}
      {hair === "curls" ? (
        <G fill={hairColor}>
          <Path d="M45 63 L43 44 Q47 22 81 22 Q113 22 117 46 L113 64 L106 47 L53 48 L53 64Z" />
          <Circle cx="49" cy="40" r="11" />
          <Circle cx="62" cy="29" r="12" />
          <Circle cx="80" cy="26" r="13" />
          <Circle cx="99" cy="30" r="12" />
          <Circle cx="111" cy="42" r="10" />
          <Circle cx="65" cy="43" r="12" />
          <Circle cx="86" cy="40" r="13" />
          <Circle cx="102" cy="45" r="10" />
        </G>
      ) : null}
      {hair === "long" || hair === "bun" ? (
        <Path
          d="M44 65 Q41 25 77 24 Q115 20 116 65 L109 57 L102 40 Q81 58 52 53 L52 66Z"
          fill={hairColor}
        />
      ) : null}
      {hair === "shaved" ? (
        <Path
          d="M47 54 Q46 27 80 27 Q114 27 113 54 L108 46 Q80 32 52 46Z"
          fill={hairColor}
          opacity={0.72}
        />
      ) : null}
      <Path
        d="M59 64 Q65 61 71 64 M89 64 Q95 61 101 64"
        fill="none"
        stroke={hairColor}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <Ellipse cx="65" cy="73" rx="3.3" ry="4.5" fill="#252823" />
      <Ellipse cx="95" cy="73" rx="3.3" ry="4.5" fill="#252823" />
      <Circle cx="66" cy="72" r="1" fill="#FFFFFF" />
      <Circle cx="96" cy="72" r="1" fill="#FFFFFF" />
      <Path
        d="M79 75 L76 84 Q80 87 84 84"
        fill="none"
        stroke="#38251D"
        strokeOpacity={0.25}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <Path
        d="M69 92 Q80 100 91 92"
        fill="none"
        stroke="#55372B"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <Path d="M108 134 L114 134 L114 143 L111 146 L108 143Z" fill={trim} />
    </Svg>
  );
}
