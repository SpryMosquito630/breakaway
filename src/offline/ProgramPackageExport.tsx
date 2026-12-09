import { useLocale } from "../i18n/LocaleProvider";
import { offlineText, offlineStatus } from "../i18n/offlineText";
import { programName } from "../i18n/presentProgram";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { haptic } from "../utils/haptics";
import { Button, useTheme } from "../components/ui";
import { offlinePrograms } from "./manifest";
import { exportProgramPackage } from "./exportPackage";
import type { PackageProgress } from "./packageTypes";
import { formatUnit } from "../i18n/catalog";
export function ProgramPackageExport() {
  const { s, C } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof offlineText>[0]) => offlineText(key, locale);
  const [selected, select] = useState(offlinePrograms[0].id);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<PackageProgress>();
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);
  async function save() {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setStatus("");
    setFailed(false);
    setProgress(undefined);
    try {
      const result = await exportProgramPackage(selected, {
        signal: current.signal,
        onProgress: (next) => {
          if (mounted.current) setProgress(next);
        },
      });
      if (mounted.current) setStatus(result);
    } catch (error) {
      if (mounted.current) {
        const cancelled = error instanceof Error && error.name === "AbortError";
        setFailed(!cancelled);
        setStatus(
          cancelled
            ? "Package cancelled."
            : error instanceof Error
              ? `${error.message} Try the export again when ready.`
              : "The package could not be exported. Try again.",
        );
      }
    } finally {
      controller.current = null;
      if (mounted.current) {
        setBusy(false);
        setProgress(undefined);
      }
    }
  }
  const program = offlinePrograms.find((item) => item.id === selected)!;
  const percent = progress?.total
    ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
    : 0;
  return (
    <View style={{ gap: 12 }}>
      <View>
        {offlinePrograms.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="radio"
            aria-checked={selected === item.id}
            accessibilityLabel={`${programName(item.id, locale)}, ${item.instructions} ${copy("guides")}, ${item.videos} ${copy("video examples")}`}
            accessibilityState={{ checked: selected === item.id, disabled: busy }}
            disabled={busy}
            onPress={() => {
              if (selected !== item.id) {
                haptic("selection");
                select(item.id);
                setStatus("");
              }
            }}
            style={({ pressed }) => ({
              minHeight: 68,
              paddingVertical: 12,
              paddingHorizontal: 12,
              gap: 12,
              flexDirection: "row",
              alignItems: "center",
              borderBottomWidth: 1,
              borderColor: C.line,
              backgroundColor:
                selected === item.id ? C.pitchSoft : pressed ? C.soft : "transparent",
            })}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.h3}>{programName(item.id, locale)}</Text>
              <Text style={s.small}>
                {item.instructions} {copy("guides")} · {item.videos} {copy("videos")} ·{" "}
                {formatUnit(item.bytes / 1000000, "megabyte", locale)} {copy("media")}
              </Text>
            </View>
            {selected === item.id ? (
              <Check color={C.green} size={20} strokeWidth={2} />
            ) : null}
          </Pressable>
        ))}
      </View>
      <Button
        label={
          busy
            ? copy("Preparing ZIP…")
            : `${copy("Export")} ${programName(program.id, locale)} ZIP`
        }
        disabled={busy}
        onPress={() => void save()}
      />
      {busy ? (
        <View style={{ gap: 8 }}>
          <Text style={s.small} accessibilityLiveRegion="polite">
            {progress?.phase === "handoff"
              ? copy("Opening save options…")
              : progress?.phase === "archive"
                ? copy("Writing the program and player…")
                : `${copy("Preparing verified media")} · ${percent}%`}
          </Text>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={copy("Package media prepared")}
            accessibilityValue={{ min: 0, max: 100, now: percent }}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            style={{ height: 4, backgroundColor: C.line, borderRadius: 2 }}
          >
            <View
              style={{
                height: 4,
                width: `${percent}%`,
                backgroundColor: C.green,
                borderRadius: 2,
              }}
            />
          </View>
          {progress?.phase !== "handoff" ? (
            <Button
              kind="secondary"
              label={copy("Cancel export")}
              onPress={() => controller.current?.abort()}
            />
          ) : null}
        </View>
      ) : null}
      {status ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[s.small, failed ? { color: C.danger } : null]}
        >
          {offlineStatus(status, locale, failed)}
        </Text>
      ) : null}
      <Text style={s.small}>
        {copy("The exported program and player are in English.")}
      </Text>
      <Text style={s.small}>
        {copy(
          "Extract the ZIP, then open index.html. All four weeks, drill stages, photos and available videos work from that folder.",
        )}
      </Text>
    </View>
  );
}
