import assert from "node:assert/strict";
import test from "node:test";
import { getPalette } from "../src/theme/palette";
import { nativeHookHarness } from "./helpers/nativeHookHarness";

test("profile follow control keeps both reference states accessible, themed and inert while saving", () => {
  let theme: "dark" | "light" = "dark";
  let presses = 0;
  const haptics: string[] = [];
  const h = nativeHookHarness(
    "src/components/ProfileFollowButton.tsx",
    "ProfileFollowButton",
    {
      "react-native": {
        Pressable: "Pressable",
        Text: "Text",
        ActivityIndicator: "ActivityIndicator",
        StyleSheet: { create: (styles: unknown) => styles },
      },
      "lucide-react-native": { UserPlus: "UserPlus", UserCheck: "UserCheck" },
      "../theme/ThemeProvider": { useTheme: () => ({ C: getPalette(theme) }) },
      "../theme/typography": { systemFontFamily: "System" },
      "../utils/haptics": { haptic: (feedback: string) => haptics.push(feedback) },
    },
  );
  const draw = (following: boolean, busy = false, disabled = false, compact = false) =>
    h.render({
      following,
      busy,
      disabled,
      compact,
      label: following ? "Following" : "Follow",
      accessibilityLabel: `${following ? "Unfollow" : "Follow"} Alex Rivera`,
      onPress: () => presses++,
    });
  for (const next of ["dark", "light"] as const) {
    theme = next;
    const primary = draw(false);
    const primaryStyles = Object.assign({}, ...primary.props.style({ pressed: false }));
    assert.equal(primaryStyles.minHeight, 52);
    assert.equal(primaryStyles.width, "100%");
    assert.equal(primaryStyles.backgroundColor, getPalette(theme).lime);
    assert.ok(
      h
        .nodes()
        .some(
          (node) =>
            node.type === "UserPlus" && node.props.color === getPalette(theme).onLime,
        ),
    );
    primary.props.onPress();
    const selected = draw(true);
    const followingStyles = Object.assign(
      {},
      ...selected.props.style({ pressed: false }),
    );
    assert.equal(followingStyles.minHeight, primaryStyles.minHeight);
    assert.equal(followingStyles.width, primaryStyles.width);
    assert.equal(followingStyles.backgroundColor, "transparent");
    assert.equal(selected.props.accessibilityLabel, "Unfollow Alex Rivera");
    assert.ok(
      h
        .nodes()
        .some(
          (node) =>
            node.type === "UserCheck" && node.props.color === getPalette(theme).green,
        ),
    );
    selected.props.onPress();
  }
  assert.equal(presses, 4);
  assert.deepEqual(haptics, ["light", "light"]);
  const compact = draw(false, false, false, true);
  const compactStyle = Object.assign({}, ...compact.props.style({ pressed: false }));
  assert.equal(compactStyle.width, 48);
  assert.equal(compactStyle.minHeight, 48);
  assert.equal(
    h.nodes().some((node) => node.type === "Text"),
    false,
  );
  assert.equal(compact.props.accessibilityLabel, "Follow Alex Rivera");
  for (const [busy, disabled] of [
    [true, false],
    [false, true],
  ]) {
    const blocked = draw(false, busy, disabled);
    assert.equal(blocked.props.disabled, true);
    assert.equal(blocked.props.accessibilityState.disabled, true);
    assert.equal(blocked.props.accessibilityState.busy, busy);
    blocked.props.onPress();
  }
  assert.equal(presses, 4);
  assert.deepEqual(haptics, ["light", "light"]);
});
