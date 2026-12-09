# Native concentric corners

Implemented December 1, 2026 for the [referenced reel](https://www.instagram.com/reel/DdAmwJAtGg9/). Its specific rule is that adjacent nested rounded corners share a center and continue adapting when their container changes size. It does not prescribe a global radius, color, typography, or navigation redesign.

## Actual Apple API

iOS 26+ uses Apple's SwiftUI `ConcentricRectangle` and `containerShape`, through `@expo/ui/swift-ui`. This is not a JavaScript radius subtraction approximation. The SDK-compatible installation resolved `@expo/ui` 58.0.30. The native shape was rendered successfully in the existing Expo Go 58.0.7 on the isolated iOS 26.5 capture simulator; no native build or deployment was performed.

Each affected surface has one SwiftUI `Host` and `ZStack` containing both the container shape context and its inset `ConcentricRectangle`. The existing React Native controls and content remain above this noninteractive, accessibility-hidden background. A separate `Host` inside an arbitrary React Native child would not inherit its parent's SwiftUI container, so that approach is deliberately avoided.

| Surface                                  | Container / actual inset                            | Native corner treatment                                                                                                                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Train Plan/Drills rail                   | Existing radius 16; padding 4                       | Selected segment's outer-edge corners are concentric. Its interior end keeps the existing 12-point rounded end using Apple's fixed corner style.                                                                                                                               |
| Analyze New clip/My reports rail         | Existing radius 16; padding 4                       | Same treatment. Both panes retain their mounting, selection and accessibility behavior.                                                                                                                                                                                        |
| Coach composer/send                      | Existing radius 16, border 1, padding 4; send 48×48 | Native canvas includes the border. The adjacent right corners are concentric; left corners retain their independent 12-point control shape. When multiline content moves the top edge far from the container corner, Apple's concentric minimum preserves its rounded top end. |
| Onboarding Height & weight unit selector | Existing radius 8; padding 4; no gap                | Selected control's outer-edge corners are concentric. Interior end retains its 7-point shape using Apple's fixed corner style.                                                                                                                                                 |

Segment placement uses current measured width, so resizing updates the native shape's padding. Coach placement uses current measured composer width and height. These calculations position shapes; they do not calculate radii.

Train and Analyze native indicators use interruptible SwiftUI ease-out at the existing 180 ms duration. Expo UI 58 does not expose the incumbent custom Bézier curve. Their existing 160 ms React Native content transitions remain unchanged, as do the fallback indicator timing and curve. Reduced motion, focus/workspace visibility and app foreground status gate native motion. Switching to a still state remounts only the decorative Host, settling any in-flight native animation; pane content remains mounted.

Android, web and iOS below 26 retain the existing React Native appearance and animations. Apple provides this API starting with iOS 26; Expo's native implementation returns an empty view on older systems, so the platform fallback is explicit.

## Evaluated and preserved

The active Train, Analyze, Coach, Progress, onboarding, drill detail/media, practice and Settings implementations were inspected for actual adjacent nested rounded contours. Free-standing buttons, pills, avatar circles, floating image controls and padded content cards do not all inherit a surrounding rectangle's corners. Existing full-edge media clipping remains in place. Settings groups already clip their edge-touching rows.

Progress's bespoke 378×424 reference SVG already uses matching inset contours; its frame, scaling, green palette, coordinates, typography, initial 50 ratings and local photo feature were not edited. Other onboarding shapes and the 15-step flow were preserved. No storage, permissions, consent, ratings, service settings or routes were changed.

Expo UI's `clipShape` binding does not accept `ConcentricRectangle`, although it exposes the native shape as a component. Consequently this work does not claim to apply native concentric clipping to existing React Native photo/media views. Legacy/inactive screens were not restyled.

## Verification

- Native iOS 26.5 / Expo Go: isolated fixture rendered the actual Apple shape plus React Native content; resized from 180 to 300 points. A subsequent fixture imported the actual `AnalysisPanes` and shared native background components under the real theme, locale and navigation providers. Screenshots show selection changes, narrower rails, and an expanded composer retaining the bottom-right relationship. This is simulator evidence, not a physical-device or native keyboard gesture test.
- Native captures: `output/playwright/concentric-native/smoke-ios26.png`, `smoke-resized-ios26.png`, `app-components-ios26.png`, `app-components-resized-ios26.png`.
- The capture simulator was restored to the existing Breakaway preview on port 8086 and its actual Train screen rendered successfully with the native rail (`restored-breakaway-ios26.png`). The isolated fixture process on 8088 was stopped, and the owned browser session was closed.
- Browser fallback: owned isolated session, English 390 px dark and Spanish 320 px light. Train/Analyze rapid retargeting, editable Coach composer, initial Progress rating 50, Settings My plan route and viewport fit passed; no page errors. Rendered captures are under `output/playwright/concentric-corners/`.
- Canonical source checks exclude the existing unrelated `* 2.*` sync copies without altering them: TypeScript passed, all 644 tests passed, Prettier passed. Focused tests cover rapid retargeting, reduced motion, focus/background/unmount, onboarding, navigation, profile photos and player-card ratings.

Primary implementation references: [Apple ConcentricRectangle](https://developer.apple.com/documentation/swiftui/concentricrectangle), [Expo SDK 58 native binding](https://github.com/expo/expo/blob/sdk-58/packages/expo-ui/ios/ConcentricRectangleView.swift), [Expo Go 58.0.7 version](https://github.com/expo/expo/blob/sdk-58/apps/expo-go/ios/Exponent/Supporting/Info.plist), [Expo Go bundled ExpoUI pod](https://github.com/expo/expo/blob/sdk-58/apps/expo-go/ios/Podfile.lock).
