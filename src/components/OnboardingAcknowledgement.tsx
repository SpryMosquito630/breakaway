import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import type {
  OnboardingAcknowledgement as Acknowledgement,
  OnboardingCoachChoice,
} from "../domain/onboardingAcknowledgement";
import type { AgeBand } from "../domain/model";
import type { Locale } from "../i18n/catalog";
import { onboardingAcknowledgementCopy } from "../i18n/onboardingAcknowledgement";

type Colors = {
  background: string;
  line: string;
  lime: string;
  white: string;
  muted: string;
};

function CheckboxRow({
  label,
  checked,
  onPress,
  colors,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  colors: Colors;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.line, opacity: pressed ? 0.75 : 1 },
      ]}
    >
      <View
        style={[
          styles.checkbox,
          {
            borderColor: checked ? colors.lime : colors.muted,
            backgroundColor: checked ? colors.lime : colors.background,
          },
        ]}
      >
        {checked ? <Check size={16} color={colors.background} strokeWidth={2.5} /> : null}
      </View>
      <Text style={[styles.label, { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

/** Training and optional local provider permission share one slide; neither proves age or identity. */
export function OnboardingAcknowledgement({
  value,
  onToggle,
  ageBand,
  coachChoice,
  onCoachToggle,
  busy = false,
  locale,
  colors,
}: {
  value: Acknowledgement;
  onToggle: (key: keyof Acknowledgement) => void;
  ageBand: AgeBand | undefined;
  coachChoice: OnboardingCoachChoice;
  onCoachToggle: (key: keyof OnboardingCoachChoice) => void;
  busy?: boolean;
  locale: Locale;
  colors: Colors;
}) {
  const copy = onboardingAcknowledgementCopy[locale];
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const eligible = ageBand === "adult" || ageBand === "13to17";
  return (
    <View style={styles.content}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.white }]}>
        {copy.title}
      </Text>
      <View>
        {(["trainingSafety", "aiLimitations"] as const).map((key) => (
          <CheckboxRow
            key={key}
            label={copy[key]}
            checked={value[key]}
            onPress={() => onToggle(key)}
            disabled={busy}
            colors={colors}
          />
        ))}
      </View>
      {eligible ? (
        <View style={styles.sharing}>
          <Text style={[styles.sectionHeading, { color: colors.white }]}>
            {copy.coachTitle}
          </Text>
          <Text style={[styles.note, { color: colors.muted }]}>{copy.sharing}</Text>
          {ageBand === "13to17" ? (
            <Text style={[styles.note, { color: colors.white }]}>
              {copy.guardianHandoff}
            </Text>
          ) : null}
          <View>
            <CheckboxRow
              label={ageBand === "13to17" ? copy.guardianAllow : copy.allowCoach}
              checked={coachChoice.allowOpenAi}
              onPress={() => onCoachToggle("allowOpenAi")}
              disabled={busy}
              colors={colors}
            />
            {coachChoice.allowOpenAi ? (
              <CheckboxRow
                label={copy.savedTraining}
                checked={coachChoice.savedTrainingAllowed}
                onPress={() => onCoachToggle("savedTrainingAllowed")}
                disabled={busy}
                colors={colors}
              />
            ) : null}
          </View>
          <Text style={[styles.note, { color: colors.muted }]}>{copy.optional}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.privacy}
            accessibilityState={{ expanded: privacyOpen }}
            aria-expanded={privacyOpen}
            onPress={() => setPrivacyOpen((open) => !open)}
            style={styles.privacyButton}
          >
            <Text style={[styles.note, { color: colors.lime }]}>{copy.privacy}</Text>
          </Pressable>
          {privacyOpen ? (
            <Text style={[styles.note, { color: colors.muted }]}>
              {copy.privacyDetails}
              {ageBand === "13to17" ? ` ${copy.guardianDetails}` : ""}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  sharing: { gap: 8 },
  heading: {
    fontFamily: "Archivo_600SemiBold",
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
  },
  sectionHeading: { fontFamily: "Archivo_600SemiBold", fontSize: 18, lineHeight: 24 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    minHeight: 64,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    marginTop: 1,
    flexShrink: 0,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    flex: 1,
    fontFamily: "Archivo_400Regular",
    fontSize: 16,
    lineHeight: 24,
  },
  note: { fontFamily: "Archivo_400Regular", fontSize: 14, lineHeight: 21 },
  privacyButton: { minHeight: 48, alignSelf: "flex-start", justifyContent: "center" },
});
