import { useEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Button, useTheme } from "./ui";
import { useLocale } from "../i18n/LocaleProvider";
import { trackCopy } from "../i18n/achievementTracks";
import { replays } from "../replays/storage";
import {
  achievementActionToken,
  achievementTrackStore,
  recordAchievementAction,
} from "../social/lifetimeStores";
import { hasAchievementAction } from "../social/achievementTrackLedger";

/** Mounted only in the detail of a durably saved replay. */
export function ReplayTakeaway({ id }: { id: string }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const ledger = achievementTrackStore.useStore();
  const [value, setValue] = useState("");
  const [savedValue, setSavedValue] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const mounted = useRef(true);
  const generation = useRef(0);
  const pending = useRef(false);
  async function load(request = generation.current) {
    setError(false);
    try {
      const record = (await replays.list()).find((row) => row.id === id);
      if (!record) throw Error("Replay unavailable");
      if (mounted.current && request === generation.current) {
        setValue(record.takeaway ?? "");
        setSavedValue(record.takeaway ?? "");
        setReady(true);
      }
    } catch {
      if (mounted.current && request === generation.current) setError(true);
    }
  }
  useEffect(() => {
    mounted.current = true;
    const request = ++generation.current;
    pending.current = false;
    setReady(false);
    setValue("");
    setSavedValue("");
    setBusy(false);
    setError(false);
    setSaved(false);
    void load(request);
    return () => {
      mounted.current = false;
      generation.current++;
    };
  }, [id]);
  async function save() {
    if (pending.current || !value.trim()) return;
    pending.current = true;
    setBusy(true);
    setError(false);
    setSaved(false);
    const takeaway = value.trim();
    const request = generation.current;
    const actionToken = achievementActionToken();
    try {
      await replays.edit(id, { takeaway });
      // The takeaway and original clip are durable before this distinct review counts.
      const ok = await recordAchievementAction(
        { type: "review", id, takeaway },
        actionToken,
      );
      if (!ok) throw Error("Achievement save failed");
      if (mounted.current && request === generation.current) {
        setSavedValue(takeaway);
        setValue(takeaway);
        setSaved(true);
      }
    } catch {
      if (mounted.current && request === generation.current) setError(true);
    } finally {
      if (request === generation.current) {
        pending.current = false;
        if (mounted.current) setBusy(false);
      }
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.h2}>
        {trackCopy("takeaway", locale)}
      </Text>
      <Text style={s.small}>{trackCopy("takeawayBody", locale)}</Text>
      {ready ? (
        <>
          <TextInput
            accessibilityLabel={trackCopy("takeawayLabel", locale)}
            value={value}
            onChangeText={(next) => {
              setValue(next);
              setSaved(false);
            }}
            editable={!busy}
            multiline
            maxLength={500}
            placeholder={trackCopy("takeawayLabel", locale)}
            placeholderTextColor={C.muted}
            style={[s.input, { minHeight: 96, padding: 12, textAlignVertical: "top" }]}
          />
          <Button
            kind="secondary"
            label={trackCopy(busy ? "saving" : "saveTakeaway", locale)}
            disabled={
              busy ||
              !ledger.ready ||
              !value.trim() ||
              (!error &&
                value.trim() === savedValue &&
                hasAchievementAction(ledger.data, "review", id))
            }
            onPress={() => {
              void save();
            }}
          />
        </>
      ) : null}
      {error ? (
        <>
          <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
            {trackCopy("actionError", locale)}
          </Text>
          {!ready ? (
            <Button
              kind="secondary"
              label={trackCopy("retry", locale)}
              onPress={() => {
                void load();
              }}
            />
          ) : null}
        </>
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
      {saved ? (
        <Text accessibilityLiveRegion="polite" style={s.small}>
          {trackCopy("takeawaySaved", locale)}
        </Text>
      ) : null}
    </View>
  );
}
