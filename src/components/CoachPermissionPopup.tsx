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
  const [privacyDetails, setPrivacyDetails] = useState(false);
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
    setPrivacyDetails(false);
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
              <Text style={s.body}>{guardianText.handToParent}</Text>
            ) : null}
            <View style={styles.section}>
              <Text accessibilityRole="header" style={s.h3}>
                {text("Sent to OpenAI")}
              </Text>
              <Text style={s.body}>
                {ageBand === "adult"
                  ? text("Questions, recent replies, position and training focus.")
                  : guardianText.sharing}
              </Text>
              <Text style={s.small}>{text("Avoid private details.")}</Text>
            </View>
            {ageBand === "adult" ? (
              <View style={styles.section}>
                <Text accessibilityRole="header" style={s.h3}>
                  {text("Saved training")}
                </Text>
                <Text style={s.body}>
                  {text(
                    "Includes your saved plan and recent training progress automatically.",
                  )}
                </Text>
              </View>
            ) : (
              <View style={styles.savedChoice}>
                <View style={[styles.section, styles.grow]}>
                  <Text style={s.h3}>{guardianText.saved}</Text>
                  <Text style={s.small}>{guardianText.savedSummary}</Text>
                </View>
                <Switch
                  accessibilityLabel={guardianText.saved}
                  value={includeSavedTraining}
                  disabled={busy}
                  onValueChange={setIncludeSavedTraining}
                />
              </View>
            )}
            {ageBand === "13to17" ? (
              <View style={styles.section}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={guardianText.declaration}
                  accessibilityState={{ checked: guardianAttested, disabled: busy }}
                  disabled={busy}
                  onPress={() => setGuardianAttested((value) => !value)}
                  style={styles.attestation}
                >
                  <View style={[styles.checkbox, { borderColor: C.lineStrong }]}>
                    {guardianAttested ? <Check size={18} color={C.green} /> : null}
                  </View>
                  <Text style={[s.body, styles.grow]}>{guardianText.declaration}</Text>
                </Pressable>
                <Text style={s.small}>
                  {onGuardianDecision
                    ? guardianText.accountDeclaration
                    : guardianText.localOnly}
                </Text>
              </View>
            ) : null}
            <View style={styles.section}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: privacyDetails }}
                onPress={() => setPrivacyDetails((value) => !value)}
                style={styles.detailsToggle}
              >
                <Text style={[s.h3, { color: C.green }]}>
                  {text(
                    privacyDetails
                      ? "Hide storage and privacy details"
                      : "Storage and privacy details",
                  )}
                </Text>
              </Pressable>
              {privacyDetails ? (
                <View style={styles.details}>
                  {ageBand === "13to17" ? (
                    <Text style={s.small}>{guardianText.savedDetails}</Text>
                  ) : null}
                  <Text style={s.small}>
                    {text(
                      "OpenAI normally keeps safety logs up to 30 days, or longer for legal or safety reasons.",
                    )}
                  </Text>
                  <Text style={s.small}>
                    {text(
                      "Breakaway's cached replies expire after 24 hours; deletion can take longer.",
                    )}
                  </Text>
                  <Link
                    label={text("Privacy details")}
                    onPress={() => {
                      void Linking.openURL(
                        "https://developers.openai.com/api/docs/guides/your-data",
                      ).catch(() => {});
                    }}
                  />
                </View>
              ) : null}
            </View>
            {ageBand === "adult" && !onlineReady ? (
              <Text style={s.small}>
                {text(
                  "Online Coach is not available yet. Built-in guidance still works.",
                )}
              </Text>
            ) : null}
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
  section: { gap: 4 },
  grow: { flex: 1 },
  savedChoice: { flexDirection: "row", alignItems: "center", gap: 12 },
  attestation: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  detailsToggle: { minHeight: 48, justifyContent: "center" },
  details: { gap: 8 },
  actions: { padding: 20, paddingTop: 4, gap: 12 },
});
