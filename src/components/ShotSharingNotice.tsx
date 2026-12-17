import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { shotReviewProvider, type ShotSharingService } from "../domain/shotDisclosure";
import { useLocale } from "../i18n/LocaleProvider";
import { analysisCoachFormat, analysisCoachText } from "../i18n/analysisCoachCopy";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "./ui";

/** Presentation only; the screen owns approval and its current-request guards. */
export function ShotSharingNotice({
  visible,
  service,
  disabled,
  insetStyle,
  onApprove,
  onCancel,
  onDismiss,
}: {
  visible: boolean;
  service: ShotSharingService | null;
  disabled: boolean;
  insetStyle?: StyleProp<ViewStyle>;
  onApprove: () => void;
  onCancel: () => void;
  /** iOS fires this after its native presentation has fully dismissed. */
  onDismiss?: () => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof analysisCoachText>[0]) =>
    analysisCoachText(key, locale);
  const provider = shotReviewProvider(service);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onCancel}
      onDismiss={onDismiss}
    >
      <View style={[styles.shade, insetStyle]}>
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onCancel}
          style={[styles.sheet, { backgroundColor: C.bg }]}
        >
          <ScrollView contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={s.h2}>
              {copy("Send this video for analysis?")}
            </Text>
            <View style={styles.section}>
              <Text accessibilityRole="header" style={s.h3}>
                {copy("Video")}
              </Text>
              <Text style={s.body}>
                {copy(
                  service?.hosted
                    ? "Your full video and any recorded audio go to Breakaway’s Google Cloud service for body tracking."
                    : "Your full video and any recorded audio go to your connected analysis computer for body tracking.",
                )}
              </Text>
            </View>
            <View style={styles.section}>
              <Text accessibilityRole="header" style={s.h3}>
                {copy("AI feedback")}
              </Text>
              <Text style={s.body}>
                {provider
                  ? analysisCoachFormat(
                      "Up to 40 reduced-size frames and timestamps go to {0} for technique feedback. No audio goes to {0}.",
                      locale,
                      provider === "openai" ? "OpenAI" : "Google Gemini",
                    )
                  : copy("AI technique feedback is unavailable on this connection.")}
              </Text>
            </View>
            <View style={styles.section}>
              <Text accessibilityRole="header" style={s.h3}>
                {copy("Privacy")}
              </Text>
              <Text style={s.body}>
                {copy(
                  "A player selection also sends its coordinates and a video fingerprint. Your profile and training history are not included.",
                )}
              </Text>
              <Text style={s.body}>
                {copy("Only send footage you have permission to share.")}
              </Text>
            </View>
            {service?.hosted ? (
              <Text style={s.small}>
                {copy(
                  service.accountRequired
                    ? "Your verified player account authorizes this request and links it to your daily usage limits."
                    : "Firebase uses an anonymous ID and app verification to authorize the request.",
                )}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <Button
                label={copy("Send video & analyze")}
                disabled={disabled}
                onPress={onApprove}
              />
              <Button
                label={copy("Keep video local")}
                kind="secondary"
                onPress={onCancel}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  shade: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(0,0,0,.5)",
  },
  sheet: {
    padding: 24,
    borderRadius: 16,
    maxHeight: "100%",
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  content: { gap: 12 },
  section: { gap: 4 },
  actions: { gap: 8 },
});
