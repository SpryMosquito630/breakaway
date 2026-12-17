import type { PublicPlayer, PublicProfileInput } from "./networkTypes";

/** The onboarding name is already the player's identity; legacy installs may lack it. */
export function playerDisplayName(onboardingName?: string, existingName?: string) {
  return onboardingName?.trim() || existingName?.trim() || "";
}

export function playerProfileName(onboardingName?: string, existingName?: string) {
  return Array.from(playerDisplayName(onboardingName, existingName))
    .slice(0, 32)
    .join("");
}

function profileHandle(name: string, userId: string, attempt: number) {
  const slug =
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "player";
  const owner = userId
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase()
    .slice(0, 10);
  const suffix = `_${owner}${attempt ? `_${attempt}` : ""}`;
  return slug.slice(0, 24 - suffix.length) + suffix;
}

/** Preserve existing handles and let the server arbitrate automatic-handle collisions. */
export async function saveNamedPlayerProfile(
  save: (profile: PublicProfileInput) => Promise<PublicPlayer>,
  input: { name: string; userId: string; existingHandle?: string },
  current: () => boolean = () => true,
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!current()) return;
    try {
      return await save({
        name: input.name.trim(),
        handle: input.existingHandle || profileHandle(input.name, input.userId, attempt),
        listed: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      if (
        input.existingHandle ||
        !message.includes("handle") ||
        !/taken|unique|exists/.test(message)
      )
        throw error;
      if (attempt === 4) throw Error("Couldn't create your player profile. Try again.");
    }
  }
}
