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

export type ReplayTakeawayDraft = {
  id: string;
  isDirty: () => boolean;
  save: () => Promise<boolean>;
  discard: () => void;
};

/** Mounted only in the detail of a durably saved replay. */
export function ReplayTakeaway({
  id,
  draftRef,
}: {
  id: string;
  draftRef?: { current: ReplayTakeawayDraft | null };
}) {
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
  const pending = useRef<Promise<boolean> | null>(null);
  // Leave guards may run before React commits the last keystroke.
  const draft = useRef({ value: "", savedValue: "", ready: false });
  const saveRef = useRef<() => Promise<boolean>>(async () => false);
  async function load(request = generation.current) {
    setError(false);
    try {
      const record = (await replays.list()).find((row) => row.id === id);
      if (!record) throw Error("Replay unavailable");
      if (mounted.current && request === generation.current) {
        draft.current = {
          value: record.takeaway ?? "",
          savedValue: record.takeaway ?? "",
          ready: true,
        };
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
    pending.current = null;
    draft.current = { value: "", savedValue: "", ready: false };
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
  useEffect(() => {
    if (!draftRef) return;
    const request = generation.current;
    const active = () => mounted.current && request === generation.current;
    const handle: ReplayTakeawayDraft = {
      id,
      isDirty: () =>
        active() &&
        draft.current.ready &&
        draft.current.value.trim() !== draft.current.savedValue,
      save: () => (active() ? saveRef.current() : Promise.resolve(false)),
      discard: () => {
        if (!active()) return;
        draft.current.value = draft.current.savedValue;
        setValue(draft.current.savedValue);
        setSaved(false);
      },
    };
    draftRef.current = handle;
    return () => {
      if (draftRef.current === handle) draftRef.current = null;
    };
  }, [id, draftRef]);
  async function save(): Promise<boolean> {
    if (pending.current) return pending.current;
    if (!mounted.current || !draft.current.ready || !ledger.ready) return false;
    setBusy(true);
    setError(false);
    setSaved(false);
    const takeaway = draft.current.value.trim();
    const request = generation.current;
    const actionToken = achievementActionToken();
    const task = (async () => {
      try {
        await replays.edit(id, { takeaway });
        if (!mounted.current || request !== generation.current) return false;
        // Only an explicit save of nonempty text records the existing review action.
        if (takeaway) {
          const ok = await recordAchievementAction(
            { type: "review", id, takeaway },
            actionToken,
          );
          if (!ok) throw Error("Achievement save failed");
        }
        if (!mounted.current || request !== generation.current) return false;
        draft.current.savedValue = takeaway;
        setSavedValue(takeaway);
        if (draft.current.value.trim() === takeaway) {
          draft.current.value = takeaway;
          setValue(takeaway);
          setSaved(true);
          return true;
        }
        return false;
      } catch {
        if (mounted.current && request === generation.current) setError(true);
        return false;
      } finally {
        if (request === generation.current) {
          pending.current = null;
          if (mounted.current) setBusy(false);
        }
      }
    })();
    pending.current = task;
    return task;
  }
  saveRef.current = save;
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.sectionLabel}>
        {trackCopy("takeaway", locale)}
      </Text>
      <Text style={s.small}>{trackCopy("takeawayBody", locale)}</Text>
      {ready ? (
        <>
          <TextInput
            accessibilityLabel={trackCopy("takeawayLabel", locale)}
            value={value}
            onChangeText={(next) => {
              draft.current.value = next;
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
