import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Check, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { systemFontFamily } from "../theme/typography";
import { useReducedMotion } from "../hooks/useReducedMotion";
import {
  avatarHairStyles,
  avatarJerseyColors,
  avatarSkinColors,
  type AvatarPreset,
} from "../avatar/preset";
import { PlayerAvatar } from "./PlayerAvatar";
import { Button } from "./ui";
import { haptic } from "../utils/haptics";

/** Draft choices stay inside the sheet until Save; Cancel never changes identity. */
export function AvatarEditorSheet({
  initial,
  onClose,
  onSave,
  onChoosePhoto,
  onUsePhoto,
  hasPhoto,
  photoBusy = false,
}: {
  initial: AvatarPreset;
  onClose: () => void;
  onSave: (preset: AvatarPreset) => Promise<boolean>;
  onChoosePhoto: () => Promise<boolean | null>;
  onUsePhoto: () => Promise<boolean>;
  hasPhoto: boolean;
  photoBusy?: boolean;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const es = locale === "es";
  const inset = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [draft, setDraft] = useState({ ...initial });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const busy = saving || photoBusy;
  const hairLabels = es
    ? ["Corto", "De lado", "Rizos", "Largo", "Moño", "Rapado"]
    : ["Crop", "Side part", "Curls", "Long", "Bun", "Shaved"];
  const jerseyLabels = es
    ? ["Bosque", "Lima", "Blanco", "Azul", "Terracota", "Carbón"]
    : ["Forest", "Lime", "White", "Blue", "Clay", "Charcoal"];
  function choose(category: keyof AvatarPreset, value: number) {
    haptic("selection");
    setDraft((previous) => ({ ...previous, [category]: value }));
  }
  async function commit(work: () => Promise<boolean | null>) {
    if (busy) return;
    setSaving(true);
    setError(false);
    try {
      const result = await work();
      if (result) onClose();
      else if (result === false) setError(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      visible
      transparent
      animationType={reduced ? "fade" : "slide"}
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <View style={styles.shade}>
        <Pressable
          accessible={false}
          disabled={busy}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: C.bg,
              paddingBottom: Math.max(inset.bottom, 16),
              maxHeight: "92%",
            },
          ]}
        >
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={[s.h2, { flex: 1 }]}>
              {es ? "Tu avatar" : "Your avatar"}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={es ? "Cancelar" : "Cancel"}
              disabled={busy}
              onPress={onClose}
              style={styles.close}
            >
              <X size={22} strokeWidth={1.75} color={C.ink} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.preview}>
              <PlayerAvatar preset={draft} size={132} />
            </View>
            <View style={styles.group}>
              <Text style={[s.body, { fontWeight: "600" }]}>{es ? "Piel" : "Skin"}</Text>
              <View style={styles.swatches}>
                {avatarSkinColors.map((color, index) => (
                  <Pressable
                    key={color}
                    accessibilityRole="radio"
                    accessibilityLabel={`${es ? "Tono de piel" : "Skin tone"} ${index + 1}`}
                    aria-checked={draft.skin === index}
                    accessibilityState={{ checked: draft.skin === index, disabled: busy }}
                    disabled={busy}
                    onPress={() => choose("skin", index)}
                    style={[
                      styles.swatchButton,
                      { borderColor: draft.skin === index ? C.green : "transparent" },
                    ]}
                  >
                    <View style={[styles.swatch, { backgroundColor: color }]}>
                      {draft.skin === index ? (
                        <Check
                          size={20}
                          strokeWidth={2}
                          color={index < 3 ? "#251E19" : "#FFFFFF"}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.group}>
              <Text style={[s.body, { fontWeight: "600" }]}>{es ? "Pelo" : "Hair"}</Text>
              <View style={styles.hairGrid}>
                {avatarHairStyles.map((hair, index) => (
                  <Pressable
                    key={hair}
                    accessibilityRole="radio"
                    accessibilityLabel={hairLabels[index]}
                    aria-checked={draft.hair === index}
                    accessibilityState={{ checked: draft.hair === index, disabled: busy }}
                    disabled={busy}
                    onPress={() => choose("hair", index)}
                    style={[
                      styles.hairChoice,
                      {
                        backgroundColor: draft.hair === index ? C.pitchSoft : C.soft,
                        borderColor: draft.hair === index ? C.green : "transparent",
                      },
                    ]}
                  >
                    <View style={styles.hairPreview}>
                      <PlayerAvatar preset={{ ...draft, hair: index }} size={48} />
                    </View>
                    <Text style={[styles.choiceText, { color: C.ink }]}>
                      {hairLabels[index]}
                    </Text>
                    {draft.hair === index ? (
                      <Check
                        size={13}
                        strokeWidth={2.25}
                        color={C.green}
                        style={styles.hairCheck}
                      />
                    ) : null}
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.group}>
              <Text style={[s.body, { fontWeight: "600" }]}>
                {es ? "Camiseta" : "Jersey"}
              </Text>
              <View style={styles.swatches}>
                {avatarJerseyColors.map((color, index) => (
                  <Pressable
                    key={color}
                    accessibilityRole="radio"
                    accessibilityLabel={jerseyLabels[index]}
                    aria-checked={draft.jersey === index}
                    accessibilityState={{
                      checked: draft.jersey === index,
                      disabled: busy,
                    }}
                    disabled={busy}
                    onPress={() => choose("jersey", index)}
                    style={[
                      styles.swatchButton,
                      { borderColor: draft.jersey === index ? C.green : "transparent" },
                    ]}
                  >
                    <View
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: color,
                          borderWidth: 1,
                          borderColor: C.lineStrong,
                        },
                      ]}
                    >
                      {draft.jersey === index ? (
                        <Check
                          size={20}
                          strokeWidth={2}
                          color={index === 1 || index === 2 ? "#244F37" : "#FFFFFF"}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
            {error ? (
              <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
                {es
                  ? "No se pudo guardar. Inténtalo de nuevo."
                  : "Couldn’t save. Try again."}
              </Text>
            ) : null}
            <Button
              label={
                busy
                  ? es
                    ? "Guardando…"
                    : "Saving…"
                  : es
                    ? "Guardar avatar"
                    : "Save avatar"
              }
              disabled={busy}
              onPress={() => {
                void commit(() => onSave(draft));
              }}
            />
            <View style={styles.photoActions}>
              {hasPhoto ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => {
                    void commit(onUsePhoto);
                  }}
                  style={styles.photoAction}
                >
                  <Text style={[s.body, { color: C.green }]}>
                    {es ? "Usar mi foto" : "Use my photo"}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  void commit(onChoosePhoto);
                }}
                style={styles.photoAction}
              >
                <Text style={[s.body, { color: C.green }]}>
                  {es ? "Elegir foto" : "Choose photo"}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  shade: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 20,
    paddingRight: 8,
    paddingTop: 8,
  },
  close: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 20, gap: 18 },
  preview: {
    width: 132,
    height: 132,
    borderRadius: 66,
    overflow: "hidden",
    alignSelf: "center",
    marginBottom: 2,
  },
  group: { gap: 8 },
  swatches: { flexDirection: "row", justifyContent: "space-between", gap: 1 },
  swatchButton: {
    width: 45,
    minHeight: 48,
    borderWidth: 2,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  hairGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hairChoice: {
    width: "31%",
    flexGrow: 1,
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 6,
    alignItems: "center",
    gap: 4,
  },
  hairPreview: { width: 48, height: 48, borderRadius: 24, overflow: "hidden" },
  hairCheck: { position: "absolute", top: 6, right: 6 },
  choiceText: {
    fontFamily: systemFontFamily,
    fontWeight: "500",
    fontSize: 12,
    textAlign: "center",
  },
  photoActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 24,
    marginTop: -8,
  },
  photoAction: { minHeight: 48, alignItems: "center", justifyContent: "center" },
});
