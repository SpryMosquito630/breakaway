import { readConnectionConfig } from "../connected/config";
import { socialSupabasePublicConfig } from "./supabasePublicConfig";
export const readSocialConfig = readConnectionConfig;
export const socialConfig = readSocialConfig(
  process.env.EXPO_PUBLIC_SOCIAL_SUPABASE_URL ?? socialSupabasePublicConfig.url,
  process.env.EXPO_PUBLIC_SOCIAL_SUPABASE_PUBLISHABLE_KEY ??
    socialSupabasePublicConfig.key,
);
export function socialAgeAllowed(age: string | undefined) {
  return age === "adult" || age === "13to17";
}
