import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Button, useTheme } from "./ui";
import { ScalePressable } from "./usePressScale";
import { filterReplays, type ReplayFilter } from "../replays/library";
import { MAX_BYTES, MAX_REPLAYS, type SavedReplay } from "../replays/repository";
import { exportSavedReplay } from "../replays/export";
import { exportReplayFile } from "../replays/exportFile";
import type { ReplayExportKind } from "../replays/exportArtifact";
import { replays } from "../replays/storage";
import { ReplayArchivePanel } from "./ReplayArchivePanel";
import { ReplayThumbnail } from "./ReplayThumbnail";
import { replayThumbnails } from "../replays/thumbnails";
import { ChevronRight } from "lucide-react-native";
export function ShotReplayLibrary({
  records,
  onOpen,
  onDelete,
  manage = false,
  active = true,
}: {
  records: SavedReplay[];
  manage?: boolean;
  active?: boolean;
  onOpen: (record: SavedReplay) => void;
  onDelete: (record: SavedReplay) => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  const thumbnailsActive = active && !manage;
  useEffect(() => {
    replayThumbnails.prune(records.map((record) => record.id));
  }, [records]);
  useEffect(() => {
    if (!thumbnailsActive) replayThumbnails.clear();
    return () => replayThumbnails.clear();
  }, [thumbnailsActive]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReplayFilter>("all");
  useEffect(() => {
    if (records.length === 0) {
      // Hidden search/filter controls must not hide a later first saved replay.
      setQuery("");
      setFilter("all");
    }
  }, [records.length]);
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState("");
  const [exportPanel, setExportPanel] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<{
    id: string;
    text: string;
    failed: boolean;
  } | null>(null);
  const exportAbort = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      exportAbort.current?.abort();
    };
  }, []);
  async function exportReplay(id: string, kind: ReplayExportKind) {
    if (exportAbort.current || savingRef.current) return;
    const abort = new AbortController();
    exportAbort.current = abort;
    setExporting(id);
    setExportNotice(null);
    try {
      const result = await exportSavedReplay(
        replays,
        id,
        kind,
        exportReplayFile,
        abort.signal,
      );
      if (mounted.current && !abort.signal.aborted)
        setExportNotice({
          id,
          failed: false,
          text:
            result === "download-requested"
              ? "Download requested. Check your browser downloads."
              : "Share sheet closed. Check the destination you chose.",
        });
    } catch (e) {
      if (mounted.current && !abort.signal.aborted)
        setExportNotice({
          id,
          failed: true,
          text:
            e instanceof Error
              ? e.message
              : "Could not export this replay. Reopen it and retry.",
        });
    } finally {
      if (exportAbort.current === abort) exportAbort.current = null;
      if (mounted.current) setExporting(null);
    }
  }
  const visible = filterReplays(records, query, filter);
  const used = records.reduce(
    (n, record) => n + record.bytes + JSON.stringify(record).length * 2 + 4096,
    0,
  );
  const input = {
    ...s.body,
    color: C.ink,
    backgroundColor: C.soft,
    borderWidth: 1,
    borderColor: C.lineStrong,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
  };
  async function save(id: string) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await replays.edit(id, {
        title,
        tags: tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      });
      if (mounted.current) setEditing(null);
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof Error ? e.message : "Could not update this replay. Retry saving.",
        );
    } finally {
      savingRef.current = false;
      if (mounted.current) setSaving(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <View
        style={[{ gap: 12 }, !manage && { display: "none" }]}
        pointerEvents={manage ? "auto" : "none"}
        accessibilityElementsHidden={!manage}
        importantForAccessibility={manage ? "auto" : "no-hide-descendants"}
      >
        <Text accessibilityRole="header" style={s.h2}>
          {copy("Replay library")}
        </Text>
        <Text style={[s.small, { fontVariant: ["tabular-nums"] }]}>
          {records.length}/{MAX_REPLAYS} {copy("clips ·")}{" "}
          {(used / 1024 / 1024).toFixed(1)}/{MAX_BYTES / 1024 / 1024}{" "}
          {copy(
            "MB on this device. New saves replace the oldest closed clips when full.",
          )}
        </Text>
        <ReplayArchivePanel records={records} />
        {records.length > 0 ? (
          <>
            <TextInput
              accessibilityLabel={copy("Search replay titles and tags")}
              placeholder={copy("Search titles or tags")}
              placeholderTextColor={C.muted}
              value={query}
              onChangeText={setQuery}
              style={input}
              clearButtonMode="while-editing"
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {(
                [
                  ["all", copy("All")],
                  ["reviewed", copy("AI reviewed")],
                  ["unreviewed", copy("No AI review")],
                ] as const
              ).map(([value, label]) => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === value }}
                  onPress={() => setFilter(value)}
                  style={({ pressed }) => ({
                    minHeight: 48,
                    justifyContent: "center",
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: filter === value ? C.green : C.lineStrong,
                    backgroundColor: filter === value ? C.soft : "transparent",
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={[s.small, { color: filter === value ? C.green : C.ink }]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
        <Text
          accessibilityLiveRegion="polite"
          style={[s.small, { fontVariant: ["tabular-nums"] }]}
        >
          {visible.length} {copy(visible.length === 1 ? "replay" : "replays")}
          {query || filter !== "all" ? copy(" found") : copy(" saved")}
        </Text>
        {!visible.length ? (
          <Text style={s.body}>
            {records.length
              ? copy("No matching replays. Change your search or choose All.")
              : copy("No saved reports yet.")}
          </Text>
        ) : null}
        {visible.map((record) => (
          <View
            key={record.id}
            style={{
              gap: 8,
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
            }}
          >
            {editing === record.id ? (
              <View style={{ gap: 8 }}>
                <Text style={s.h3}>{copy("Edit replay")}</Text>
                <Text style={s.small}>{copy("Title · up to 80 characters")}</Text>
                <TextInput
                  accessibilityLabel={copy("Replay title")}
                  value={title}
                  onChangeText={setTitle}
                  maxLength={80}
                  editable={!saving}
                  style={input}
                />
                <Text style={s.small}>{copy("Tags · comma separated, up to 8")}</Text>
                <TextInput
                  accessibilityLabel={copy("Replay tags, separated by commas")}
                  value={tags}
                  onChangeText={setTags}
                  editable={!saving}
                  maxLength={256}
                  autoCapitalize="none"
                  style={input}
                  placeholder={copy("Left foot, shooting")}
                  placeholderTextColor={C.muted}
                />
                {error ? (
                  <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
                    {statusCopy(error)}
                  </Text>
                ) : null}
                <Button
                  label={saving ? copy("Saving…") : copy("Save details")}
                  disabled={saving || Boolean(exporting)}
                  onPress={() => void save(record.id)}
                />
                <Button
                  label={copy("Cancel")}
                  kind="secondary"
                  disabled={saving || Boolean(exporting)}
                  onPress={() => {
                    setEditing(null);
                    setError("");
                  }}
                />
              </View>
            ) : (
              <>
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel={format(
                    "Open {0}, {1}",
                    record.title,
                    new Date(record.createdAt).toLocaleDateString(
                      locale === "es" ? "es" : undefined,
                    ),
                  )}
                  disabled={Boolean(exporting)}
                  onPress={() => onOpen(record)}
                  style={({ pressed }) => ({
                    minHeight: 64,
                    paddingVertical: 8,
                    gap: 8,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={s.h3}>{record.title}</Text>
                  <Text
                    style={[
                      s.small,
                      { color: C.trainingDate, fontVariant: ["tabular-nums"] },
                    ]}
                  >
                    {new Date(record.createdAt).toLocaleDateString(
                      locale === "es" ? "es" : undefined,
                    )}{" "}
                    · {record.analysis.duration.toFixed(1)}
                    {copy("s ·")}{" "}
                    {record.report?.technique
                      ? copy("AI reviewed")
                      : copy("No AI review")}
                  </Text>
                  {record.tags?.length ? (
                    <Text style={[s.small, { color: C.ink }]}>
                      {record.tags.join(" · ")}
                    </Text>
                  ) : null}
                </ScalePressable>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel={format("Edit details for {0}", record.title)}
                    disabled={saving || Boolean(exporting)}
                    onPress={() => {
                      setEditing(record.id);
                      setTitle(record.title);
                      setTags((record.tags ?? []).join(", "));
                      setError("");
                    }}
                    style={{
                      minHeight: 48,
                      justifyContent: "center",
                      paddingHorizontal: 8,
                    }}
                  >
                    <Text style={[s.small, { color: C.green }]}>
                      {copy("Edit details")}
                    </Text>
                  </ScalePressable>
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel={format("Delete {0}", record.title)}
                    disabled={saving || Boolean(exporting)}
                    onPress={() => onDelete(record)}
                    style={{
                      minHeight: 48,
                      justifyContent: "center",
                      paddingHorizontal: 8,
                    }}
                  >
                    <Text style={[s.small, { color: C.danger }]}>{copy("Delete")}</Text>
                  </ScalePressable>
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel={format("Export {0}", record.title)}
                    accessibilityState={{ expanded: exportPanel === record.id }}
                    disabled={saving || Boolean(exporting)}
                    onPress={() => {
                      setExportPanel(exportPanel === record.id ? null : record.id);
                      setExportNotice(null);
                    }}
                    style={{
                      minHeight: 48,
                      justifyContent: "center",
                      paddingHorizontal: 8,
                    }}
                  >
                    <Text style={[s.small, { color: C.green }]}>{copy("Export")}</Text>
                  </ScalePressable>
                </View>
                {exportPanel === record.id ? (
                  <View style={{ gap: 8 }}>
                    <Text style={s.small}>
                      {copy(
                        "Export the original saved video or report JSON. JSON contains no video and cannot restore a replay; these files are not a full app backup.",
                      )}
                    </Text>
                    <Button
                      label={
                        exporting === record.id
                          ? copy("Preparing export…")
                          : copy("Original video")
                      }
                      accessibilityLabel={format(
                        "Export original video for {0}",
                        record.title,
                      )}
                      kind="secondary"
                      disabled={Boolean(exporting)}
                      onPress={() => void exportReplay(record.id, "video")}
                    />
                    <Button
                      label={copy("Report JSON")}
                      accessibilityLabel={format(
                        "Export report JSON for {0}",
                        record.title,
                      )}
                      kind="secondary"
                      disabled={Boolean(exporting)}
                      onPress={() => void exportReplay(record.id, "report")}
                    />
                  </View>
                ) : null}
                {exportNotice?.id === record.id ? (
                  <Text
                    accessibilityRole={exportNotice.failed ? "alert" : undefined}
                    accessibilityLiveRegion="polite"
                    style={[s.small, { color: exportNotice.failed ? C.danger : C.muted }]}
                  >
                    {exportNotice.text}
                  </Text>
                ) : null}
              </>
            )}
          </View>
        ))}
      </View>
      {!manage ? (
        records.length ? (
          records.map((record) => (
            <ScalePressable
              key={record.id}
              accessibilityRole="button"
              accessibilityLabel={format(
                "Open {0}, {1}",
                record.title,
                new Date(record.createdAt).toLocaleDateString(
                  locale === "es" ? "es" : undefined,
                ),
              )}
              disabled={Boolean(exporting)}
              onPress={() => onOpen(record)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 100,
                padding: 12,
                borderRadius: 16,
                backgroundColor: C.soft,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              {thumbnailsActive ? (
                <ReplayThumbnail id={record.id} />
              ) : (
                <View style={{ width: 88, height: 76 }} />
              )}
              <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
                <Text style={s.h3} numberOfLines={2}>
                  {record.title}
                </Text>
                <Text
                  style={[
                    s.small,
                    { color: C.trainingDate, fontVariant: ["tabular-nums"] },
                  ]}
                >
                  {new Date(record.createdAt).toLocaleDateString(
                    locale === "es" ? "es" : undefined,
                    { month: "short", day: "numeric" },
                  )}{" "}
                  · {record.analysis.duration.toFixed(1)}
                  {copy("s")}
                </Text>
                <Text style={s.small}>
                  {record.report?.technique ? copy("AI reviewed") : copy("No AI review")}
                </Text>
              </View>
              <ChevronRight size={18} color={C.muted} strokeWidth={1.5} aria-hidden />
            </ScalePressable>
          ))
        ) : (
          <Text style={s.body}>{copy("No saved reports yet.")}</Text>
        )
      ) : null}
    </View>
  );
}
