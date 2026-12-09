import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Pressable, Text, View } from "react-native";
import { Button, useTheme } from "./ui";
import { MAX_BYTES, MAX_REPLAYS, type SavedReplay } from "../replays/repository";
import type { PreparedArchive } from "../replays/archiveService";
import {
  pickArchive,
  archiveDigest,
  readArchiveVideo,
  shareArchive,
  withArchiveInputs,
  shareArchiveFiles,
  prepareArchiveFile,
} from "../replays/archiveFile";
const archiveAdapter = {
  digest: archiveDigest,
  read: readArchiveVideo,
  share: shareArchive,
  inputs: withArchiveInputs,
  files: shareArchiveFiles,
  prepare: prepareArchiveFile,
};
import {
  exportReplayArchive,
  importPreparedReplayArchive,
  previewReplayArchive,
} from "../replays/archiveService";
import { replays } from "../replays/storage";
const footprint = (r: SavedReplay) => r.bytes + JSON.stringify(r).length * 2 + 4096;
export function ReplayArchivePanel({ records }: { records: SavedReplay[] }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const focused = useIsFocused();
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [preview, setPreview] = useState<PreparedArchive | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const previewRef = useRef<PreparedArchive | null>(null);
  const showPreview = (value: PreparedArchive | null) => {
    previewRef.current?.dispose();
    previewRef.current = value;
    setPreview(value);
  };
  const active = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
      previewRef.current?.dispose();
    };
  }, []);
  useEffect(() => {
    if (!focused) {
      active.current?.abort();
      showPreview(null);
    }
  }, [focused]);
  const ids =
    selected === null
      ? records.map((r) => r.id)
      : selected.filter((id) => records.some((r) => r.id === id));
  const conflicts =
    preview?.records.filter((c) => records.some((r) => r.id === c.id)) ?? [];
  const full = Boolean(
    preview &&
    (records.length + preview.records.length > MAX_REPLAYS ||
      [...records, ...preview.records].reduce((n, r) => n + footprint(r), 0) > MAX_BYTES),
  );
  async function run(
    label: string,
    action: (signal: AbortSignal) => Promise<string | null>,
  ) {
    if (active.current) return;
    const abort = new AbortController();
    active.current = abort;
    setBusy(label);
    setNotice("");
    setFailed(false);
    try {
      const message = await action(abort.signal);
      if (mounted.current && !abort.signal.aborted && message) setNotice(message);
    } catch (error) {
      if (mounted.current && !abort.signal.aborted) {
        setFailed(true);
        setNotice(
          error instanceof Error ? error.message : "Archive could not finish. Retry.",
        );
      }
    } finally {
      if (active.current === abort) active.current = null;
      if (mounted.current) setBusy("");
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        disabled={Boolean(busy)}
        onPress={() => setExpanded(!expanded)}
        style={{ minHeight: 48, justifyContent: "center" }}
      >
        <Text style={[s.body, { color: C.green }]}>
          {copy("Replay backup & restore")}
        </Text>
      </Pressable>
      {expanded ? (
        <View
          style={{
            gap: 12,
            paddingBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: C.line,
          }}
        >
          <Text style={s.small}>
            {copy(
              "One .breakaway file includes videos, reports and replay details. Training history is backed up separately in Settings.",
            )}
          </Text>
          {preview ? (
            <>
              <Text accessibilityRole="header" style={s.h3}>
                {copy("Review import")}
              </Text>
              <Text style={s.small}>
                {preview.records.length}{" "}
                {copy(preview.records.length === 1 ? "clip" : "clips")} ·{" "}
                {(preview.records.reduce((n, c) => n + c.bytes, 0) / 1024 / 1024).toFixed(
                  1,
                )}{" "}
                {copy("MB · video hashes verified")}
              </Text>
              {preview.records.map((record) => (
                <Text key={record.id} style={s.body}>
                  {record.title} ·{" "}
                  {record.report?.technique ? copy("AI reviewed") : copy("No AI review")}
                  {conflicts.some((c) => c.id === record.id)
                    ? copy(" · already saved")
                    : ""}
                </Text>
              ))}
              {conflicts.length ? (
                <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
                  {copy(
                    "These replay IDs are already saved. Keep the existing clips, or delete them before importing this archive.",
                  )}
                </Text>
              ) : null}
              {full ? (
                <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
                  {copy(
                    "This import exceeds 20 clips or 200 MB. Delete unneeded clips first.",
                  )}
                </Text>
              ) : null}
              <Button
                label={
                  statusCopy(busy) ||
                  format(
                    "Import {0} {1}",
                    preview.records.length,
                    copy(preview.records.length === 1 ? "replay" : "replays"),
                  )
                }
                disabled={Boolean(busy) || Boolean(conflicts.length) || full}
                onPress={() =>
                  void run("Importing…", async (signal) => {
                    const imported = await importPreparedReplayArchive(
                      replays,
                      preview,
                      signal,
                    );
                    if (mounted.current && !signal.aborted) showPreview(null);
                    return `${imported.length} ${copy(imported.length === 1 ? "replay imported" : "replays imported")}.`;
                  })
                }
              />
              <Button
                label={copy("Discard import")}
                kind="secondary"
                disabled={Boolean(busy)}
                onPress={() => {
                  showPreview(null);
                  setNotice("");
                }}
              />
            </>
          ) : (
            <>
              {records.length ? (
                <>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    <Button
                      label={copy("Select all")}
                      kind="secondary"
                      disabled={Boolean(busy)}
                      onPress={() => setSelected(null)}
                    />
                    <Button
                      label={copy("Clear selection")}
                      kind="secondary"
                      disabled={Boolean(busy)}
                      onPress={() => setSelected([])}
                    />
                  </View>
                  {records.map((record) => (
                    <Pressable
                      key={record.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked: ids.includes(record.id),
                        disabled: Boolean(busy),
                      }}
                      disabled={Boolean(busy)}
                      onPress={() =>
                        setSelected(
                          ids.includes(record.id)
                            ? ids.filter((id) => id !== record.id)
                            : [...ids, record.id],
                        )
                      }
                      style={{
                        minHeight: 48,
                        justifyContent: "center",
                        paddingHorizontal: 12,
                        borderWidth: 1,
                        borderColor: ids.includes(record.id) ? C.green : C.lineStrong,
                        borderRadius: 12,
                        backgroundColor: ids.includes(record.id) ? C.soft : "transparent",
                      }}
                    >
                      <Text style={s.body}>
                        {ids.includes(record.id) ? copy("Selected · ") : ""}
                        {record.title}
                      </Text>
                    </Pressable>
                  ))}
                  <Button
                    label={
                      statusCopy(busy) ||
                      format(
                        "Back up {0} {1}",
                        ids.length,
                        copy(ids.length === 1 ? "replay" : "replays"),
                      )
                    }
                    kind="secondary"
                    disabled={Boolean(busy) || !ids.length}
                    onPress={() =>
                      void run("Preparing backup…", (signal) =>
                        exportReplayArchive(replays, ids, archiveAdapter, signal),
                      )
                    }
                  />
                </>
              ) : null}
              <Button
                label={statusCopy(busy) || copy("Choose replay archive")}
                kind="secondary"
                disabled={Boolean(busy)}
                onPress={() =>
                  void run("Verifying archive…", async (signal) => {
                    const bytes = await pickArchive(signal);
                    if (!bytes) return null;
                    const clips = await previewReplayArchive(
                      bytes,
                      archiveAdapter,
                      signal,
                    );
                    if (mounted.current && !signal.aborted) showPreview(clips);
                    else clips.dispose();
                    return null;
                  })
                }
              />
            </>
          )}
          {busy ? (
            <Button
              label={copy("Cancel")}
              kind="secondary"
              onPress={() => {
                active.current?.abort();
                setNotice("Archive canceled.");
              }}
            />
          ) : null}
          {notice ? (
            <Text
              accessibilityRole={failed ? "alert" : undefined}
              accessibilityLiveRegion="polite"
              style={[s.small, { color: failed ? C.danger : C.muted }]}
            >
              {statusCopy(notice)}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
