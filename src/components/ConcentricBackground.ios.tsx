import { useEffect, useState } from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";
import { ConcentricRectangle, EdgeCornerStyle, Host, ZStack } from "@expo/ui/swift-ui";
import {
  animation,
  Animation,
  containerShape,
  foregroundStyle,
  opacity as nativeOpacity,
  padding,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import type {
  ConcentricSegmentProps,
  ConcentricSendProps,
} from "./ConcentricBackground.types";

export const hasNativeConcentricCorners = Number(Platform.Version) >= 26;

function useForeground() {
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (value) =>
      setForeground(value === "active"),
    );
    return () => subscription.remove();
  }, []);
  return foreground;
}

/** One SwiftUI ancestry for both the container and its native inset shape. */
export function ConcentricSegmentBackground({
  outerRadius,
  inset,
  selectedIndex,
  fill,
  interiorRadius,
  motionEnabled = false,
}: ConcentricSegmentProps) {
  const [width, setWidth] = useState(0);
  const foreground = useForeground();
  if (!hasNativeConcentricCorners) return null;
  const moving = motionEnabled && foreground;
  const segmentWidth = Math.max(0, (width - 2 * inset) / 2);
  // Only the corners adjacent to the rail edge are concentric. The other end
  // remains the existing rounded control end, using Apple's fixed corner style.
  const leading =
    selectedIndex === 0
      ? EdgeCornerStyle.concentric()
      : EdgeCornerStyle.fixed(interiorRadius);
  const trailing =
    selectedIndex === 1
      ? EdgeCornerStyle.concentric()
      : EdgeCornerStyle.fixed(interiorRadius);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 ? (
        <Host
          key={moving ? "moving" : "still"}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          ignoreSafeArea="all"
        >
          <ZStack
            modifiers={[
              containerShape(
                shapes.roundedRectangle({
                  cornerRadius: outerRadius,
                  roundedCornerStyle: "circular",
                }),
              ),
              animation(
                Animation.easeOut({ duration: moving ? 0.18 : 0 }),
                selectedIndex,
              ),
            ]}
          >
            <ConcentricRectangle
              corners={{
                topLeadingCorner: leading,
                bottomLeadingCorner: leading,
                topTrailingCorner: trailing,
                bottomTrailingCorner: trailing,
              }}
              modifiers={[
                foregroundStyle(fill),
                padding({
                  top: inset,
                  bottom: inset,
                  leading: inset + selectedIndex * segmentWidth,
                  trailing: inset + (1 - selectedIndex) * segmentWidth,
                }),
              ]}
            />
          </ZStack>
        </Host>
      ) : null}
    </View>
  );
}

/** The send control shares the composer's right-hand corner centers. */
export function ConcentricSendBackground({ fill, opacity }: ConcentricSendProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  if (!hasNativeConcentricCorners) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // The composer has a 1-point border; include it in the native container.
      style={styles.composerCanvas}
      onLayout={(event) => setSize(event.nativeEvent.layout)}
    >
      {size.width > 0 && size.height > 0 ? (
        <Host style={StyleSheet.absoluteFill} pointerEvents="none" ignoreSafeArea="all">
          <ZStack
            modifiers={[
              containerShape(
                shapes.roundedRectangle({
                  cornerRadius: 16,
                  roundedCornerStyle: "circular",
                }),
              ),
            ]}
          >
            <ConcentricRectangle
              corners={{
                topLeadingCorner: EdgeCornerStyle.fixed(12),
                bottomLeadingCorner: EdgeCornerStyle.fixed(12),
                // A multiline composer moves the top edge away from its corner.
                topTrailingCorner:
                  size.height - 53 < 16
                    ? EdgeCornerStyle.concentric()
                    : EdgeCornerStyle.concentric(12),
                bottomTrailingCorner: EdgeCornerStyle.concentric(),
              }}
              modifiers={[
                foregroundStyle(fill),
                nativeOpacity(opacity),
                padding({
                  leading: Math.max(5, size.width - 53),
                  trailing: 5,
                  top: Math.max(5, size.height - 53),
                  bottom: 5,
                }),
              ]}
            />
          </ZStack>
        </Host>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  composerCanvas: { position: "absolute", top: -1, bottom: -1, left: -1, right: -1 },
});
