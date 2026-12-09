import { renderProgressReport } from "../i18n/renderProgressReport";
import { presentLocalNotice } from "../i18n/localNotices";
import { countLabel, template } from "../i18n/templates";
import { formatNumber } from "../i18n/catalog";
import { presentAssessmentProtocol } from "../i18n/progressCopy";
import { useLocale } from "../i18n/LocaleProvider";
import { useState } from "react";
import { Text, View } from "react-native";
import { useApp } from "../state/AppState";
import { Button, Chip, Disclosure, Link, Page, useTheme } from "../components/ui";
import {
  progressReport,
  progressReportHtml,
  type ReportPeriod,
} from "../domain/progressReport";
import { assessmentProtocols } from "../domain/assessments";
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
      setNotice(await exportProgressReport(renderProgressReport(report, locale)));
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
      <View style={{ gap: 8 }}>
        <Text style={s.h2}>{text("Test results")}</Text>
        <Text style={s.small}>
          {text("Latest and best results in this period. Use the same setup each time.")}
        </Text>
      </View>
      {report.skills.map((skill) => {
        const p = presentAssessmentProtocol(skill.id, locale);
        const raw = (value: number) =>
          `${formatNumber(value, locale)}${p.measure === "seconds" ? " s" : ""}`;
        return (
          <View
            key={skill.id}
            style={{
              gap: 8,
              paddingBottom: 16,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
            }}
          >
            <Text style={s.h3}>{p.title}</Text>
            {skill.latest ? (
              <>
                <Text style={s.body}>
                  {text("Latest")} {raw(skill.latest.value)} · {text("best")}{" "}
                  {raw(skill.best!.value)} ·{" "}
                  {new Date(skill.latest.date).toLocaleDateString(locale)}
                </Text>
                {skill.delta !== null ? (
                  <Text
                    style={[s.small, { color: skill.delta < 0 ? C.danger : C.muted }]}
                  >
                    {template(
                      "report.delta",
                      {
                        delta: `${skill.delta > 0 ? "+" : ""}${formatNumber(skill.delta, locale)}`,
                      },
                      locale,
                    )}
                  </Text>
                ) : null}
                <Disclosure
                  label={countLabel(skill.history.length, "savedResults", locale)}
                >
                  {[...skill.history].reverse().map((h, index) => (
                    <Text key={`${h.id}:${index}`} style={s.body}>
                      {new Date(h.date).toLocaleDateString(locale)} · {raw(h.value)} ·{" "}
                      {h.score}
                      /100
                    </Text>
                  ))}
                  <Text style={s.small}>{p.proxy}</Text>
                </Disclosure>
              </>
            ) : (
              <Text style={s.small}>{text("No result in this period.")}</Text>
            )}
            <Link
              label={skill.latest ? text("Retest") : text("Take test")}
              onPress={() => navigation.navigate("Assessment", { skill: skill.id })}
            />
          </View>
        );
      })}
      <Link
        label={text("Practice history")}
        onPress={() => navigation.navigate("SessionHistory")}
      />
      <Link
        label={text("Touch check history")}
        onPress={() => navigation.navigate("TouchProgress")}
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
