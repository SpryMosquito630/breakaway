import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { observeReducedMotionPreference } from "../domain/reducedMotionPreference";

/** Keep spatial motion off until the system preference is known. */
export function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(true);
  useEffect(
    () => observeReducedMotionPreference(AccessibilityInfo, setReducedMotion),
    [],
  );
  return reducedMotion;
}
