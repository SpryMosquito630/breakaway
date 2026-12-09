import { useLocale } from "../i18n/LocaleProvider";
import { offlineText } from "../i18n/offlineText";
import { programName } from "../i18n/presentProgram";
import { drillName } from "../i18n/drillNames";
import { useEffect } from "react";
import { Platform, Text, View } from "react-native";
import { Page, Title, Disclosure, SettingRow, useTheme } from "../components/ui";
import { offlineDrills, offlinePrograms, offlineSummary } from "../offline/manifest";
import { formatNumber, formatUnit, message } from "../i18n/catalog";
import { recordDiagnostic } from "../diagnostics/state";
import { ProgramPackageExport } from "../offline/ProgramPackageExport";

export function OfflineLibraryScreen({
  onOpenDrill,
}: {
  onBack?: () => void;
  onOpenDrill?: (id: string) => void;
}) {
  const { s } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof offlineText>[0]) => offlineText(key, locale);
  const size = (bytes: number) => formatUnit(bytes / 1000000, "megabyte", locale);
  useEffect(() => {
    void recordDiagnostic("offline.opened");
  }, []);
  return (
    <Page contentStyle={{ gap: 16 }}>
      <Title
        title={message("offline.title", locale)}
        body={copy("Save a program for practice without internet.")}
      />
      <ProgramPackageExport />
      <Disclosure label={copy("What is in the ZIP?")}>
        <Text style={s.small}>
          {copy(
            "Written guidance and all three practice stages are included for each program drill. Videos are licensed movement examples; missing examples stay marked. Credits and a SHA-256 file manifest travel with every package.",
          )}
        </Text>
        <Text style={s.small}>
          {copy(
            "Save the whole ZIP and extract it before opening index.html in a browser. Some phone file viewers cannot run HTML; use a desktop browser if needed. The package has its own timer and does not contain your personal history or schedule.",
          )}
        </Text>
        <Text style={s.small}>
          {copy(
            "Files and your browser manage exported copies. Delete them there to reclaim their storage. Built-in app assets stay in the app.",
          )}
        </Text>
      </Disclosure>
      <Disclosure
        label={`${message("offline.missing", locale)} (${offlineSummary.missingVideos.length})`}
      >
        <Text style={s.small}>
          {copy(
            "Written guidance and photos are included for every drill below. External video links need internet and do not fill these gaps.",
          )}
        </Text>
        {offlineSummary.missingVideos.map((drill) =>
          onOpenDrill ? (
            <SettingRow
              key={drill.id}
              label={drillName(drill, locale)}
              value={copy("Guide + photo · no bundled video")}
              onPress={() => onOpenDrill(drill.id)}
            />
          ) : (
            <Text key={drill.id} style={s.body}>
              {drillName(drill, locale)}
            </Text>
          ),
        )}
      </Disclosure>
      <Disclosure
        label={`${copy("All built-in drills")} (${formatNumber(offlineSummary.drills, locale)})`}
      >
        {offlineDrills.map((drill) =>
          onOpenDrill ? (
            <SettingRow
              key={drill.id}
              label={drillName(drill, locale)}
              value={drill.video ? copy("Guide + photo + video") : copy("Guide + photo")}
              onPress={() => onOpenDrill(drill.id)}
            />
          ) : (
            <View key={drill.id} style={{ paddingVertical: 8 }}>
              <Text style={s.h3}>{drillName(drill, locale)}</Text>
              <Text style={s.small}>
                {drill.video ? copy("Guide + photo + video") : copy("Guide + photo")}
              </Text>
            </View>
          ),
        )}
      </Disclosure>
      <Disclosure label={copy("Built-in content details")}>
        <Text style={s.small}>
          {message(
            Platform.OS === "web" ? "offline.webLimit" : "offline.nativeLimit",
            locale,
          )}
        </Text>
        <Text style={s.small}>
          {copy(
            "Built-in content is part of the app. Program ZIPs are separate exported copies. Video examples show a core movement; they do not demonstrate every program routine.",
          )}
        </Text>
        <View style={{ gap: 4 }}>
          <Text style={s.h2}>
            {message("offline.bytes", locale)}: {size(offlineSummary.bytes)}
          </Text>
          <Text style={s.small}>
            {copy("Videos")} {size(offlineSummary.videoBytes)} ·{" "}
            {copy("photos and posters")}{" "}
            {size(offlineSummary.photoBytes + offlineSummary.posterBytes)}
            {copy(
              ". Shared files counted once; text and app installation size excluded.",
            )}
          </Text>
        </View>
        <Text style={s.small}>
          {copy(
            "Program counts use unique drills across all four weeks. Shared media size by program:",
          )}{" "}
          {offlinePrograms
            .map((program) => `${programName(program.id, locale)} ${size(program.bytes)}`)
            .join(" · ")}
          .
        </Text>
        <Text style={s.small}>
          {copy(
            "Media ledger reviewed November 16, 2026. Native bundled assets are counted from their actual files. External source pages need internet.",
          )}
        </Text>
      </Disclosure>
    </Page>
  );
}
