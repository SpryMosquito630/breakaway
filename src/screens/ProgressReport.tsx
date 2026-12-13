import { renderProgressReport } from "../i18n/renderProgressReport";
import { presentLocalNotice } from "../i18n/localNotices";
import { countLabel } from "../i18n/templates";
import { useLocale } from "../i18n/LocaleProvider";
import { useState } from "react";
import { Text, View } from "react-native";
import { useApp } from "../state/AppState";
import { Button, Chip, Link, Page, useTheme } from "../components/ui";
import { progressReport, type ReportPeriod } from "../domain/progressReport";
import { exportProgressReport } from "../backup/exportReport";

export function ProgressReport({ navigation }: { navigation: any }) {
  const { data } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const [period, setPeriod] = useState<ReportPeriod>(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const report = progressReport(data, period);
  async function share() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setNotice(await exportProgressReport(renderProgressReport(report, locale, false)));
    } catch (e) {
      setError(e instanceof Error ? e.message : text("Could not export this report."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page>
      <View style={s.chips}>
        {([7, 30, 90, "all"] as const).map((v) => (
          <Chip
            key={v}
            label={v === "all" ? text("All time") : countLabel(v, "days", locale)}
            selected={period === v}
            onPress={() => {
              setPeriod(v);
              setNotice("");
            }}
          />
        ))}
      </View>
      <Text style={s.body}>
        {countLabel(report.practicedDays, "practiceDays", locale)} ·{" "}
        {countLabel(report.complete, "completedSessions", locale)} ·{" "}
        {countLabel(Math.floor(report.seconds / 60), "loggedMinutes", locale)}
      </Text>
      <Link
        label={text("Practice history")}
        onPress={() => navigation.navigate("SessionHistory")}
      />
      <View style={{ gap: 8 }}>
        <Text style={s.h2}>{text("Share a report")}</Text>
        <Text style={s.small}>
          {text(
            "Exports only the results and practice history above. Private notes and videos are excluded.",
          )}
        </Text>
        <Button
          label={busy ? text("Preparing report…") : text("Export report")}
          disabled={busy}
          onPress={() => void share()}
        />
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {presentLocalNotice(error, locale)}
        </Text>
      ) : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={s.small}>
          {presentLocalNotice(notice, locale)}
        </Text>
      ) : null}
    </Page>
  );
}
