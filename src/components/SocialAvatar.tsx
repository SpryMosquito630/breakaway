import { Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { parseAvatarSeed } from "../avatar/preset";
import { PlayerAvatar } from "./PlayerAvatar";
export function SocialAvatar({
  name,
  avatarSeed,
  size = 48,
  fallback = "question",
}: {
  name: string;
  avatarSeed?: string;
  size?: number;
  fallback?: "question" | "initial";
}) {
  const { C } = useTheme();
  const preset = parseAvatarSeed(avatarSeed);
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: C.soft,
        borderWidth: 1,
        borderColor: C.lineStrong,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {preset ? (
        <PlayerAvatar preset={preset} size={size} />
      ) : (
        <Text
          style={{
            color: C.ink,
            fontSize: size * 0.3,
            fontFamily: systemFontFamily,
            fontWeight: "400",
          }}
        >
          {fallback === "initial"
            ? (Array.from(name.trim().replace(/^@+/u, "").trim().toUpperCase())[0] ?? "?")
            : "?"}
        </Text>
      )}
    </View>
  );
}
