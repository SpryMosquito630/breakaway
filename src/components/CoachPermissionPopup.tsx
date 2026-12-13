import { useLayoutEffect, useRef, useState } from "react";
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Check } from "lucide-react-native";
import { guardianCoachCopy } from "../i18n/guardianCoach";
import { SafeAreaView } from "react-native-safe-area-context";
import type { AgeBand } from "../domain/model";
import { useLocale } from "../i18n/LocaleProvider";
import { coachPermissionCopy } from "../i18n/coachPermission";
import { useTheme } from "../theme/ThemeProvider";
import { Button, Link } from "./ui";
import { permissionFor } from "../coachAi/permission";
import { coachPermissionStore } from "../coachAi/permissionStore";

export function CoachPermissionPopup({
  visible,
  ageBand,
  onlineReady = false,
  accountId,
  onDone,
  onGuardianDecision,
}: {
  visible: boolean;
  ageBand: AgeBand | undefined;
  onlineReady?: boolean;
  accountId?: string;
  onGuardianDecision?: (
    choice: "allowed" | "declined",
    includeSavedTraining: boolean,
  ) => Promise<void>;
  onDone: (result: "allowed" | "declined" | "failed") => void;
}) {
  const { locale } = useLocale();
  const { C, s } = useTheme();
  const text = (key: Parameters<typeof coachPermissionCopy>[0]) =>
    coachPermissionCopy(key, locale);
  const guardianText = guardianCoachCopy(locale);
  const [guardianAttested, setGuardianAttested] = useState(false);
  const [includeSavedTraining, setIncludeSavedTraining] = useState(false);
  const [busy, setBusy] = useState(false);
  const epoch = useRef(0);
  const finishing = useRef(false);
  const delivered = useRef(false);
  const operationPermissionRevision = useRef<number | null>(null);
  function invalidatePending() {
    if (
      operationPermissionRevision.current !== coachPermissionStore.getSnapshot().revision
    )
      return;
    if (ageBand === "13to17" && onGuardianDecision && accountId)
      void coachPermissionStore.save(
        permissionFor("13to17", "declined", accountId, false)!,
      );
    else void coachPermissionStore.clear();
  }
  useLayoutEffect(() => {
    epoch.current++;
    finishing.current = false;
    delivered.current = false;
    operationPermissionRevision.current = null;
    setBusy(false);
    setGuardianAttested(false);
    setIncludeSavedTraining(false);
    return () => {
      epoch.current++;
      if (finishing.current && !delivered.current) invalidatePending();
    };
  }, [visible, ageBand, accountId]);
  function deliver(result: "allowed" | "declined" | "failed") {
    if (delivered.current) return;
    delivered.current = true;
    onDone(result);
  }
  const eligible = ageBand === "adult" || ageBand === "13to17";
  async function decide(choice: "allowed" | "declined") {
    if (
      finishing.current ||
      !eligible ||
      (choice === "allowed" && ageBand === "13to17" && !guardianAttested)
    )
      return;
    finishing.current = true;
    operationPermissionRevision.current = coachPermissionStore.getSnapshot().revision;
    setBusy(true);
    const current = epoch.current;
    const savedTrainingAllowed =
      choice === "allowed" && (ageBand === "adult" || includeSavedTraining);
    const record = permissionFor(ageBand, choice, accountId, savedTrainingAllowed)!;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const saved = await Promise.race([
      ageBand === "13to17" && onGuardianDecision
        ? onGuardianDecision(choice, savedTrainingAllowed)
            .then(() => true)
            .catch(() => false)
        : coachPermissionStore.save(record),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), 4000);
      }),
    ]);
    if (timer) clearTimeout(timer);
    if (epoch.current !== current) return;
    if (!saved) invalidatePending();
    deliver(saved ? choice : "failed");
  }
  function dismiss() {
    if (delivered.current) return;
    if (!finishing.current) {
      void decide("declined");
      return;
    }
    epoch.current++;
    invalidatePending();
    deliver("declined");
  }
  return (
    <Modal
      visible={visible && eligible}
      transparent
      animationType="fade"
      onRequestClose={dismiss}
    >
      <SafeAreaView style={styles.backdrop}>
        <View style={[styles.panel, { backgroundColor: C.bg }]} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={s.h2}>
              {text(
                ageBand === "13to17"
                  ? "For a parent or guardian"
                  : "Allow OpenAI for Coach?",
              )}
            </Text>
            {ageBand === "13to17" ? (
              <>
                <Text style={s.body}>{guardianText.handToParent}</Text>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={guardianText.declaration}
                  accessibilityState={{ checked: guardianAttested, disabled: busy }}
                  disabled={busy}
                  onPress={() => setGuardianAttested((value) => !value)}
                  style={{
                    minHeight: 48,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderWidth: 1,
                      borderColor: C.lineStrong,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {guardianAttested ? <Check size={18} color={C.green} /> : null}
                  </View>
                  <Text style={[s.body, { flex: 1 }]}>{guardianText.declaration}</Text>
                </Pressable>
                <Text style={s.small}>
                  {onGuardianDecision
                    ? guardianText.accountDeclaration
                    : guardianText.localOnly}
                </Text>
              </>
            ) : null}
            <Text style={s.body}>
              {ageBand === "adult"
                ? text(
                    "Coach sends questions, recent replies, position, training focus, your saved plan and recent training progress to OpenAI. Avoid private details.",
                  )
                : guardianText.sharing}
            </Text>
            <Text style={s.small}>
              {text(
                "OpenAI normally keeps safety logs up to 30 days, or longer for legal or safety reasons.",
              )}
            </Text>
            {ageBand === "13to17" ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={s.body}>{guardianText.saved}</Text>
                  <Text style={s.small}>{guardianText.savedDetails}</Text>
                </View>
                <Switch
                  accessibilityLabel={guardianText.saved}
                  value={includeSavedTraining}
                  disabled={busy}
                  onValueChange={setIncludeSavedTraining}
                />
              </View>
            ) : null}
            <Text style={s.small}>
              {text(
                "Breakaway's cached replies expire after 24 hours; deletion can take longer.",
              )}
            </Text>
            {ageBand === "adult" && !onlineReady ? (
              <Text style={s.small}>
                {text(
                  "Online Coach is not available yet. Built-in guidance still works.",
                )}
              </Text>
            ) : null}
            <Link
              label={text("Privacy details")}
              onPress={() => {
                void Linking.openURL(
                  "https://developers.openai.com/api/docs/guides/your-data",
                ).catch(() => {});
              }}
            />
          </ScrollView>
          <View style={styles.actions}>
            <Button
              disabled={busy || (ageBand === "13to17" && !guardianAttested)}
              label={text(busy ? "Saving…" : "Allow OpenAI")}
              onPress={() => void decide("allowed")}
            />
            <Button
              disabled={busy}
              label={text("Not now")}
              kind="secondary"
              onPress={() => void decide("declined")}
            />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  panel: {
    maxHeight: "92%",
    maxWidth: 560,
    width: "100%",
    alignSelf: "center",
    borderRadius: 16,
  },
  content: { padding: 20, gap: 12 },
  actions: { padding: 20, paddingTop: 4, gap: 12 },
});
