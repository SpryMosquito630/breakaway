import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { UserCheck, UserPlus } from "lucide-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { systemFontFamily } from "../theme/typography";
import { haptic } from "../utils/haptics";

/** Relationship control; saving and account guards stay with the caller. */
export function ProfileFollowButton({
  following,
  label,
  accessibilityLabel,
  disabled = false,
  busy = false,
  compact = false,
  onPress,
}: {
  following: boolean;
  label: string;
  accessibilityLabel: string;
  disabled?: boolean;
  busy?: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  const { C } = useTheme();
  const Icon = following ? UserCheck : UserPlus;
  const foreground = following ? C.green : C.onLime;
  const inactive = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy, selected: following }}
      disabled={inactive}
      onPress={() => {
        if (inactive) return;
        if (!following) haptic("light");
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        compact ? styles.compact : null,
        {
          backgroundColor: following ? "transparent" : C.lime,
          borderColor: following ? C.lineStrong : C.lime,
          borderBottomColor: following ? C.lineStrong : `${C.onLime}40`,
          borderBottomWidth: following ? 2 : 4,
          opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={foreground} size="small" />
      ) : (
        <Icon size={22} strokeWidth={2.5} color={foreground} accessible={false} />
      )}
      {compact ? null : (
        <Text style={[styles.label, { color: foreground }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: "stretch",
    width: "100%",
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 2,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  label: {
    flexShrink: 1,
    fontFamily: systemFontFamily,
    fontWeight: "700",
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
  },
  compact: {
    alignSelf: "center",
    width: 48,
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexShrink: 0,
  },
});
