import { template } from "../i18n/templates";
import { presentLocalNotice } from "../i18n/localNotices";
import { goalLabel } from "../i18n/domainLabels";
import { useLocale } from "../i18n/LocaleProvider";
import { useState } from "react";
import { Alert, Platform, Text, TextInput, View } from "react-native";
import { useApp } from "../state/AppState";
import { Button, Disclosure, Page, useTheme } from "../components/ui";
import {
  readTrainingBackup,
  trainingBackup,
  trainingBackupSummary,
  MAX_TRAINING_BACKUP_CHARS,
} from "../domain/trainingBackup";
import { exportTrainingFile } from "../backup/exportFile";
import { readTrainingFile } from "../backup/readFile";
import { recordDiagnostic } from "../diagnostics/state";
import { achievementTrackStore, trainingLifetime } from "../social/lifetimeStores";

export function TrainingBackup() {
  const {
    data,
    savedData,
    catalog,
    restoreTrainingBackup,
    listTrainingRecoveryCopies,
    readTrainingRecoveryCopy,
    error: storeError,
  } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const [raw, setRaw] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof trainingBackupSummary> | null>(
    null,
  );
  const [copies, setCopies] = useState<Awaited<
    ReturnType<typeof listTrainingRecoveryCopies>
  > | null>(null);
  const [shownCopies, setShownCopies] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const check = (value: string) => {
    setError("");
    setNotice("");
    setPreview(null);
    setRaw(value);
    try {
      setPreview(trainingBackupSummary(readTrainingBackup(value, catalog, data)));
    } catch (e) {
      setError(e instanceof Error ? e.message : text("This backup could not be read."));
    }
  };
  async function create() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await trainingLifetime.record(savedData, catalog);
      await achievementTrackStore.load();
      if (achievementTrackStore.getSnapshot().error)
        throw new Error(achievementTrackStore.getSnapshot().error!);
      setNotice(
        await exportTrainingFile(
          trainingBackup(savedData, new Date(), achievementTrackStore.get()),
        ),
      );
      void recordDiagnostic("backup.exported").catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : text("Could not export training."));
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await restoreTrainingBackup(raw);
      setRaw("");
      setPreview(null);
      setCopies(null);
      setNotice(
        text("Training restored. Your previous save is kept in recovery storage."),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : text("Could not restore training."));
    } finally {
      setBusy(false);
    }
  }
  async function findCopies() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setCopies(await listTrainingRecoveryCopies());
      setShownCopies(5);
    } catch (e) {
      setError(e instanceof Error ? e.message : text("Could not find saved copies."));
    } finally {
      setBusy(false);
    }
  }
  async function openCopy(key: string, download: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const portable = await readTrainingRecoveryCopy(key);
      if (download) setNotice(await exportTrainingFile(portable));
      else check(portable);
    } catch (e) {
      setError(e instanceof Error ? e.message : text("Could not read this saved copy."));
    } finally {
      setBusy(false);
    }
  }
  function confirm() {
    const message = text(
      "Replace this device’s training with this backup? Replay videos and other tools stay as they are. Your current training save will be preserved for recovery.",
    );
    if (Platform.OS === "web") {
      if (window.confirm(message)) void restore();
    } else
      Alert.alert(text("Restore training?"), message, [
        { text: text("Cancel"), style: "cancel" },
        { text: text("Restore"), onPress: () => void restore() },
      ]);
  }
  return (
    <Page>
      <Text style={s.body}>
        {text(
          "Save your preferences, plans, practice history and test results as a file.",
        )}
      </Text>
      <Text style={s.small}>
        {text(
          "Includes notebook entries, custom drills and programs. Live sessions, replay videos, private onboarding notes, accounts and other tools are excluded.",
        )}
      </Text>
      <Button
        label={busy ? text("Working…") : text("Export training backup")}
        disabled={busy || !!storeError}
        onPress={() => void create()}
      />
      <Button
        label={text("Choose backup file")}
        kind="secondary"
        disabled={busy}
        onPress={() =>
          void readTrainingFile()
            .then((value) => {
              if (value !== null) check(value);
            })
            .catch((e) => setError(e.message))
        }
      />
      <Disclosure label={text("Paste a backup")}>
        <TextInput
          accessibilityLabel={text("Training backup JSON")}
          value={raw}
          onChangeText={(value) => {
            setRaw(value);
            setPreview(null);
            setError("");
          }}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={MAX_TRAINING_BACKUP_CHARS}
          editable={!busy}
          placeholder={text("Paste the JSON file contents")}
          placeholderTextColor={C.muted}
          style={[
            s.body,
            {
              minHeight: 130,
              padding: 12,
              borderWidth: 1,
              borderColor: C.lineStrong,
              borderRadius: 12,
              textAlignVertical: "top",
            },
          ]}
        />
        <Button
          label={text("Check backup")}
          kind="secondary"
          disabled={busy || !raw.trim()}
          onPress={() => check(raw)}
        />
      </Disclosure>
      {preview ? (
        <View style={{ gap: 12 }}>
          <Text style={s.h2}>{text("Backup contents")}</Text>
          <Text style={s.body}>
            {template(
              "backup.contents",
              {
                sessions: preview.sessions,
                tests: preview.tests,
                touches: preview.touchChecks,
                custom: preview.customDrills,
              },
              locale,
            )}
          </Text>
          <Button
            label={text("Restore this training")}
            disabled={busy || !!data.active}
            onPress={confirm}
          />
          {data.active ? (
            <Text style={s.small}>
              {text("Finish your current session before restoring.")}
            </Text>
          ) : null}
        </View>
      ) : null}
      <Disclosure label={text("Previous saves on this device")}>
        <Text style={s.small}>
          {text(
            "Find training preserved before a restore or repair. Preview a copy before replacing training, or export it as a backup. Unreadable originals remain in recovery storage.",
          )}
        </Text>
        <Button
          label={text("Find previous saves")}
          kind="secondary"
          disabled={busy}
          onPress={() => void findCopies()}
        />
        {copies?.length === 0 ? (
          <Text style={s.small}>
            {text("No readable previous training saves were found.")}
          </Text>
        ) : null}
        {copies?.slice(0, shownCopies).map((copy, index) => (
          <View key={copy.key} style={{ gap: 8 }}>
            <Text style={s.h3}>
              {text("Saved copy")} {index + 1} · {goalLabel(copy.goal, locale)}
            </Text>
            <Text style={s.small}>
              {template(
                "backup.contents",
                {
                  sessions: copy.sessions,
                  tests: copy.tests,
                  touches: copy.touchChecks,
                  custom: copy.customDrills,
                },
                locale,
              )}
            </Text>
            <Button
              label={template("backup.preview", { index: index + 1 }, locale)}
              kind="secondary"
              disabled={busy}
              onPress={() => void openCopy(copy.key, false)}
            />
            <Button
              label={template("backup.export", { index: index + 1 }, locale)}
              kind="secondary"
              disabled={busy}
              onPress={() => void openCopy(copy.key, true)}
            />
          </View>
        ))}
        {copies && copies.length > shownCopies ? (
          <Button
            label={text("Show more saved copies")}
            kind="secondary"
            disabled={busy}
            onPress={() => setShownCopies((count) => count + 5)}
          />
        ) : null}
      </Disclosure>
      {error ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {presentLocalNotice(error, locale)}
        </Text>
      ) : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {presentLocalNotice(notice, locale)}
        </Text>
      ) : null}
    </Page>
  );
}
