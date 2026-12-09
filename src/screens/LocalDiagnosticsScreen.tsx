import { presentLocalNotice } from "../i18n/localNotices";
import { useLocale } from "../i18n/LocaleProvider";
import { useState } from "react";
import { Alert, Platform, Switch, Text, View } from "react-native";
import { Button, Disclosure, Page, useTheme } from "../components/ui";
import {
  diagnosticsStore,
  setDiagnosticsEnabled,
  clearDiagnostics,
  exportDiagnostics,
} from "../diagnostics/state";
import { diagnosticEvents, diagnosticTotals } from "../diagnostics/domain";
import { exportDiagnosticFile } from "../diagnostics/exportFile";
import { formatNumber } from "../i18n/catalog";
export function LocalDiagnosticsScreen(_props: { onBack?: () => void }) {
  const { s, C } = useTheme();
  const { text, t, locale } = useLocale();
  const { data, ready, error, retry } = diagnosticsStore.useStore();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const totals = diagnosticTotals(data);
  const hasCounts = diagnosticEvents.some((event) => totals[event] > 0);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setNotice("");
    try {
      const result = await action();
      if (result === false) setNotice(text("Counts could not be saved. Try again."));
    } catch (e) {
      setNotice(
        e instanceof Error
          ? e.message
          : text("Could not complete this action. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }
  function clear() {
    if (Platform.OS === "web") {
      if (
        window.confirm(
          text("Clear all local diagnostic counts? This does not change your training."),
        )
      )
        void run(clearDiagnostics);
    } else
      Alert.alert(text("Clear local counts?"), text("Your training stays as it is."), [
        { text: text("Cancel"), style: "cancel" },
        {
          text: text("Clear counts"),
          style: "destructive",
          onPress: () => void run(clearDiagnostics),
        },
      ]);
  }
  return (
    <Page>
      <Text style={s.body}>{t("diagnostics.privacy")}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 16,
          paddingVertical: 12,
        }}
      >
        <Text style={[s.h3, { flex: 1 }]}>{t("diagnostics.enabled")}</Text>
        <Switch
          accessibilityLabel={t("diagnostics.enabled")}
          value={data.enabled}
          disabled={!ready || busy || !!error}
          onValueChange={(enabled) => void run(() => setDiagnosticsEnabled(enabled))}
          trackColor={{ false: C.lineStrong, true: C.green }}
        />
      </View>
      <Text style={s.small}>{t("diagnostics.retention")}</Text>
      {error ? (
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
            {presentLocalNotice(error, locale)}
          </Text>
          <Button
            label={text("Retry saving counts")}
            kind="secondary"
            onPress={() => void run(retry)}
            disabled={busy}
          />
        </View>
      ) : null}
      <Text style={s.h2}>{text("Last 30 days")}</Text>
      {!ready ? (
        <Text style={s.small}>{text("Loading local counts…")}</Text>
      ) : !hasCounts ? (
        <Text style={s.body}>{t("diagnostics.empty")}</Text>
      ) : (
        diagnosticEvents
          .filter((event) => totals[event] > 0)
          .map((event) => (
            <View
              key={event}
              style={{
                flexDirection: "row",
                gap: 16,
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderColor: C.line,
              }}
            >
              <Text style={[s.body, { flex: 1 }]}>{t(`event.${event}`)}</Text>
              <Text style={s.h3}>{formatNumber(totals[event], locale)}</Text>
            </View>
          ))
      )}

      <Button
        label={t("diagnostics.export")}
        kind="secondary"
        disabled={!ready || busy || !hasCounts || !!error}
        onPress={() =>
          void run(async () => {
            setNotice(await exportDiagnosticFile(await exportDiagnostics()));
          })
        }
      />
      <Button
        label={t("diagnostics.clear")}
        kind="secondary"
        disabled={!ready || busy || !hasCounts || !!error}
        onPress={clear}
      />
      {notice ? (
        <Text accessibilityRole="alert" style={s.body}>
          {presentLocalNotice(notice, locale)}
        </Text>
      ) : null}
      <Disclosure label={text("What gets counted?")}>
        <Text style={s.small}>
          These are activity totals, not improvement scores or conversion rates. Counts
          begin only after you opt in. Daily boundaries use UTC.
        </Text>
        <Text style={s.body}>
          {text(
            "Successful setup, practice starts and endings, saved tests and plans, exported backups, visits to the offline library, and dispatched analysis requests and their outcomes. No event contains a personal field, identifier, drill name, timestamp finer than a day, or raw result.",
          )}
        </Text>
        <Text style={s.small}>
          {text(
            "Export includes grouped operation totals and counting limits. Requests, retries and outcomes are independent counts; they do not measure unique clips or conversion rates.",
          )}
        </Text>
        <Text style={s.small}>
          Export creates a file only when you choose it. There is no remote analytics
          service, automatic upload, or cross-device tracking.
        </Text>
      </Disclosure>
    </Page>
  );
}
