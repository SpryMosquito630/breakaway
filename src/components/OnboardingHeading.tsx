import { Text, type TextProps } from "react-native";

type OnboardingHeadingProps = Pick<
  TextProps,
  | "style"
  | "testID"
  | "onLayout"
  | "allowFontScaling"
  | "maxFontSizeMultiplier"
  | "accessibilityLabel"
> & {
  text: string;
  focused: boolean;
  reducedMotion: boolean;
  animationKey?: string | number;
};

/** The scene owns navigation motion; the complete heading is readable immediately. */
export function OnboardingHeading({
  text,
  accessibilityLabel,
  style,
  testID,
  onLayout,
  allowFontScaling,
  maxFontSizeMultiplier,
}: OnboardingHeadingProps) {
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel={accessibilityLabel ?? text}
      style={style}
      testID={testID}
      onLayout={onLayout}
      allowFontScaling={allowFontScaling}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
    >
      {text}
    </Text>
  );
}
