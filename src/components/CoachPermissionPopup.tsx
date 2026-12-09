import { useLayoutEffect, useRef, useState } from "react";
import { Linking, Modal, ScrollView, StyleSheet, Text, View } from "react-native";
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
  onDone,
}: {
  visible: boolean;
  ageBand: AgeBand | undefined;
  onlineReady?: boolean;
  onDone: (result: "allowed" | "declined" | "failed") => void;
}) {
  const { locale } = useLocale();
  const { C, s } = useTheme();
  const text = (key: Parameters<typeof coachPermissionCopy>[0]) =>
    coachPermissionCopy(key, locale);
  const [busy, setBusy] = useState(false);
  const epoch = useRef(0);
  const finishing = useRef(false);
  const delivered = useRef(false);
  useLayoutEffect(() => {
    epoch.current++;
    finishing.current = false;
    delivered.current = false;
    setBusy(false);
    return () => {
      epoch.current++;
      if (finishing.current && !delivered.current) void coachPermissionStore.clear();
    };
  }, [visible, ageBand]);
  function deliver(result: "allowed" | "declined" | "failed") {
    if (delivered.current) return;
    delivered.current = true;
    onDone(result);
  }
  const eligible = ageBand === "adult" || ageBand === "13to17";
  async function decide(choice: "allowed" | "declined") {
    if (finishing.current || !eligible) return;
    finishing.current = true;
    setBusy(true);
    const current = epoch.current;
    const record = permissionFor(ageBand, choice)!;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const saved = await Promise.race([
      coachPermissionStore.save(record),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), 4000);
      }),
    ]);
    if (timer) clearTimeout(timer);
    if (epoch.current !== current) return;
    if (!saved) void coachPermissionStore.clear();
    deliver(saved ? choice : "failed");
  }
  function dismiss() {
    if (delivered.current) return;
    if (!finishing.current) {
      void decide("declined");
      return;
    }
    epoch.current++;
    void coachPermissionStore.clear();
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
                <Text style={s.body}>
                  {text(
                    "I'm this player's parent or guardian, and I allow their questions to be sent to OpenAI for Coach replies.",
                  )}
                </Text>
                <Text style={s.small}>
                  {text(
                    "Permission can be saved, but online Coach for teens is not available yet.",
                  )}
                </Text>
              </>
            ) : null}
            <Text style={s.body}>
              {text(
                "Coach sends questions, recent replies, position and training focus to OpenAI. Avoid private details.",
              )}
            </Text>
            <Text style={s.small}>
              {text(
                "OpenAI normally keeps safety logs up to 30 days, or longer for legal or safety reasons.",
              )}
            </Text>
            <Text style={s.small}>
              {text(
                "Saved training needs a separate choice, off by default. Clear permission in Settings. Built-in plans work either way.",
              )}
            </Text>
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
              disabled={busy}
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
