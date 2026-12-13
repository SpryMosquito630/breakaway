import { useEffect, useState } from "react";
import { Text } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { type AIUsage } from "../coachAi/usage";
import { aiUsagePresentation } from "../i18n/aiUsage";

/** One quiet server-reported count; expired snapshots disappear at the UTC reset. */
export function AIUsageLine({
  usage,
  feature,
}: {
  usage: AIUsage | null;
  feature: "coach" | "analysis";
}) {
  const { s } = useTheme();
  const { locale } = useLocale();
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!usage) return;
    const delay = Date.parse(usage.resetAt) - Date.now();
    if (delay <= 0) return;
    const timer = setTimeout(
      () => refresh((value) => value + 1),
      Math.min(delay + 50, 2147483647),
    );
    return () => clearTimeout(timer);
  }, [usage]);
  const presentation = aiUsagePresentation(usage, feature, locale);
  if (!presentation) return null;
  return (
    <Text style={s.small} accessibilityLabel={presentation.accessibilityLabel}>
      {presentation.text}
    </Text>
  );
}
