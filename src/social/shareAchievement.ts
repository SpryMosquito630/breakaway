import { Share } from "react-native";
export async function shareAchievement(title: string, message: string) {
  await Share.share({ title, message });
}
