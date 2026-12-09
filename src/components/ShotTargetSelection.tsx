import { useLocale } from "../i18n/LocaleProvider";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
  type AnalysisCoachTemplateKey,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import { useRef } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
  type PressableProps,
} from "react-native";
import { Button, useTheme } from "./ui";
import {
  targetPointFromDisplay,
  targetPointToDisplay,
  type ShotTargetSelection,
} from "../domain/shotTarget";
import type { PreviewFit } from "../domain/videoPreview";

/** Mounted only when the discovered connection advertises the complete v1 path. */
export function ShotTargetSelection({
  available,
  selection,
  editing,
  busy,
  error,
  disabled,
  onStart,
  onCancel,
  onConfirm,
  onClear,
}: {
  available: boolean;
  selection: ShotTargetSelection | null;
  editing: boolean;
  busy: boolean;
  error: string;
  disabled: boolean;
  onStart: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  onClear: () => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const statusCopy = (value: string) => analysisCoachStatus(value, locale);
  if (!available)
    return selection ? (
      <View style={{ gap: 8 }}>
        <Text style={s.small}>
          {copy(
            "This saved player selection is available for replay. Choosing another player needs a supported analysis connection.",
          )}
        </Text>
        <Button
          label={copy("Clear player selection")}
          kind="secondary"
          disabled={disabled || busy}
          onPress={onClear}
        />
      </View>
    ) : null;
  return (
    <View style={{ gap: 8 }}>
      {editing ? (
        <>
          <Text style={s.h3}>{copy("Choose the player")}</Text>
          <Text style={s.body}>
            {copy(
              "Pause on a clear frame and tap the player’s torso. Keep other people separate.",
            )}
          </Text>
          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <Button
                label={copy("Track this player")}
                disabled={!selection || busy || disabled}
                onPress={onConfirm}
              />
            </View>
            <Button
              label={copy("Cancel")}
              kind="secondary"
              onPress={onCancel}
              disabled={busy}
            />
          </View>
        </>
      ) : (
        <View style={styles.actions}>
          <View style={{ flex: 1 }}>
            <Button
              label={
                busy
                  ? copy("Reading video…")
                  : selection
                    ? copy("Choose another player")
                    : copy("Choose player")
              }
              kind="secondary"
              disabled={busy || disabled}
              onPress={onStart}
            />
          </View>
          {selection ? (
            <Button
              label={copy("Clear")}
              kind="secondary"
              disabled={busy || disabled}
              onPress={onClear}
            />
          ) : null}
        </View>
      )}
      {selection && !editing ? (
        <Text style={s.small}>
          {copy("Player selected at")}
          {selection.timestampSeconds.toFixed(2)}
          {copy("s. Tracking can stop when the body becomes unclear.")}
        </Text>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {statusCopy(error)}
        </Text>
      ) : null}
    </View>
  );
}
export function ShotTargetTapOverlay({
  source,
  viewport,
  fit,
  point,
  onPoint,
}: {
  source: { width: number; height: number };
  viewport: { width: number; height: number };
  fit: PreviewFit;
  point: { x: number; y: number } | null;
  onPoint: (point: { x: number; y: number }) => void;
}) {
  const { locale } = useLocale();
  const format = (key: AnalysisCoachTemplateKey, ...values: Array<string | number>) =>
    analysisCoachFormat(key, locale, ...values);
  const copy = (key: AnalysisCoachKey) => analysisCoachText(key, locale);
  const press = useRef<{ x: number; y: number } | null>(null);
  const cursor = point ?? { x: 0.5, y: 0.5 };
  const display = targetPointToDisplay(cursor, viewport, source, fit);
  const move = (dx: number, dy: number) =>
    onPoint({
      x: Math.max(0, Math.min(1, cursor.x + dx)),
      y: Math.max(0, Math.min(1, cursor.y + dy)),
    });
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel={copy("Player selection cursor")}
      accessibilityHint={copy(
        "Tap the torso. Use arrow keys or accessibility actions to move the cursor, then choose Track this player.",
      )}
      accessibilityValue={{
        text: format(
          "Horizontal {0} percent, vertical {1} percent",
          Math.round(cursor.x * 100),
          Math.round(cursor.y * 100),
        ),
      }}
      accessibilityActions={[
        { name: "moveLeft", label: copy("Move left") },
        { name: "moveRight", label: copy("Move right") },
        { name: "moveUp", label: copy("Move up") },
        { name: "moveDown", label: copy("Move down") },
      ]}
      onAccessibilityAction={(event) => {
        const action = event.nativeEvent.actionName;
        if (action === "moveLeft") move(-0.02, 0);
        if (action === "moveRight") move(0.02, 0);
        if (action === "moveUp") move(0, -0.02);
        if (action === "moveDown") move(0, 0.02);
      }}
      {...(Platform.OS === "web"
        ? {
            "aria-valuemin": 0,
            "aria-valuemax": 100,
            "aria-valuenow": Math.round(cursor.x * 100),
            "aria-valuetext": format(
              "Horizontal {0} percent, vertical {1} percent",
              Math.round(cursor.x * 100),
              Math.round(cursor.y * 100),
            ),
            onKeyDown: (
              event: Parameters<NonNullable<PressableProps["onKeyDown"]>>[0],
            ) => {
              const key = event.nativeEvent.key;
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key))
                return;
              event.preventDefault();
              move(
                key === "ArrowLeft" ? -0.02 : key === "ArrowRight" ? 0.02 : 0,
                key === "ArrowUp" ? -0.02 : key === "ArrowDown" ? 0.02 : 0,
              );
            },
          }
        : {})}
      onPressIn={(event) => {
        const { locationX: x, locationY: y } = event.nativeEvent;
        press.current = Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
      }}
      onPress={(event) => {
        const touch = press.current ?? {
          x: event.nativeEvent.locationX,
          y: event.nativeEvent.locationY,
        };
        press.current = null;
        const chosen = targetPointFromDisplay(touch, viewport, source, fit);
        if (chosen) onPoint(chosen);
      }}
      style={StyleSheet.absoluteFill}
    >
      {display ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: display.x - 12,
            top: display.y - 12,
            width: 24,
            height: 24,
            borderRadius: 12,
            borderWidth: 3,
            borderColor: "#FFFFFF",
            backgroundColor: "rgba(12,74,52,.75)",
          }}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" },
});
