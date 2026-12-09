import { Platform } from "react-native";
import { launchImageLibraryAsync } from "expo-image-picker";
import { createProfilePhotoPicker } from "./pickerCore";
export const pickProfilePhoto = createProfilePhotoPicker(
  launchImageLibraryAsync,
  Platform.OS,
);
