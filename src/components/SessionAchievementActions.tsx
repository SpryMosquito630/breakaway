import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { Button, useTheme } from "./ui";
import { useApp } from "../state/AppState";
import { useLocale } from "../i18n/LocaleProvider";
import { trackCopy } from "../i18n/achievementTracks";
import { achievementTrackStore, recordAchievementAction } from "../social/lifetimeStores";
import { fullyCompletedSession } from "../social/achievementTrackLedger";

export function SessionAchievementActions({
  id,
  onReflect,
}: {
  id: string;
  onReflect: () => void;
}) {
  const { savedData } = useApp();
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const ledger = achievementTrackStore.useStore();
  const session = savedData.history.find((row) => row.id === id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef(false);
  const checked = !ledger.error && Boolean(ledger.data.actions[`friend-check:${id}`]);
  if (!session || !fullyCompletedSession(session)) return null;
  async function confirm() {
    if (pending.current || !session || checked) return;
    pending.current = true;
    setBusy(true);
    setError(false);
    try {
      const ok = await recordAchievementAction({ type: "friend-check", id, session });
      if (!ok) throw Error("Save failed");
    } catch {
      setError(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={trackCopy("friend", locale)}
          accessibilityState={{ checked, disabled: busy || checked || !ledger.ready }}
          disabled={busy || checked || !ledger.ready}
          onPress={() => {
            void confirm();
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}
        >
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: checked ? C.green : C.lineStrong,
              backgroundColor: checked ? C.green : C.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {checked ? <Check size={18} color={C.onPrimary} /> : null}
          </View>
          <Text style={[s.h3, { flex: 1 }]}>
            {trackCopy(busy ? "saving" : "friend", locale)}
          </Text>
        </Pressable>
        <Text style={s.small}>
          {trackCopy(checked ? "friendSaved" : "friendBody", locale)}
        </Text>
        {error || ledger.error ? (
          <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
            {trackCopy("actionError", locale)}
          </Text>
        ) : null}
        {ledger.error ? (
          <Button
            kind="secondary"
            label={trackCopy("retry", locale)}
            onPress={() => {
              void ledger.retry();
            }}
          />
        ) : null}
      </View>
      <View style={{ gap: 8 }}>
        <Button
          label={trackCopy("reflection", locale)}
          kind="secondary"
          onPress={onReflect}
        />
        <Text style={s.small}>{trackCopy("reflectionBody", locale)}</Text>
      </View>
    </View>
  );
}
