import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";
import { AppleCoachRunner, type AppleCoachBridge } from "./appleCoach";

/** Expo Go, web and Android keep the authored guide when the optional module is absent. */
export function createAppleCoachRunner() {
  return new AppleCoachRunner(() => {
    if (Platform.OS !== "ios") return null;
    try {
      return requireOptionalNativeModule<AppleCoachBridge>("BreakawayAppleCoach");
    } catch {
      return null;
    }
  });
}
