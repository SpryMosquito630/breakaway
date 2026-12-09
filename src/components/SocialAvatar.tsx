import { Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
export function SocialAvatar({ name, size = 48 }: { name: string; size?: number }) {
  const { C } = useTheme();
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
      }}
    >
      <Text
        style={{ color: C.ink, fontSize: size * 0.3, fontFamily: "Archivo_500Medium" }}
      >
        {name
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")}
      </Text>
    </View>
  );
}
