/** Versioned, allowlisted avatar identity. Never derive appearance from a name or ID. */
export const avatarSkinColors = [
  "#F5CCAD",
  "#DDA77F",
  "#BE825C",
  "#95603F",
  "#67412D",
  "#432C23",
] as const;
export const avatarHairStyles = [
  "crop",
  "sweep",
  "curls",
  "long",
  "bun",
  "shaved",
] as const;
export const avatarJerseyColors = [
  "#244F37",
  "#BEE64B",
  "#F0EFE7",
  "#405B85",
  "#B66A50",
  "#252A30",
] as const;
export type AvatarPreset = { skin: number; hair: number; jersey: number };
export const defaultAvatar: AvatarPreset = { skin: 2, hair: 2, jersey: 0 };
export const avatarStorageKey = "breakaway-player-avatar-v1";
export type AvatarIdentity = {
  version: 1;
  preset: AvatarPreset;
  mode: "avatar" | "photo";
  chosen: boolean;
  /** Bound only by Save or an explicit directory profile submission. */
  owner: string | null;
};
export const initialAvatarIdentity = (): AvatarIdentity => ({
  version: 1,
  preset: { ...defaultAvatar },
  mode: "avatar",
  chosen: false,
  owner: null,
});
export function parseAvatarSeed(value: unknown): AvatarPreset | null {
  if (typeof value !== "string" || !/^ba1:[0-5]:[0-5]:[0-5]$/.test(value)) return null;
  const [, skin, hair, jersey] = value.split(":").map(Number);
  return { skin, hair, jersey };
}
export function avatarSeed(preset: AvatarPreset): string {
  const value = `ba1:${preset.skin}:${preset.hair}:${preset.jersey}`;
  if (!parseAvatarSeed(value)) throw Error("Invalid avatar preset.");
  return value;
}
export function restoreAvatarIdentity(value: unknown): AvatarIdentity {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid saved avatar.");
  const saved = value as Partial<AvatarIdentity>;
  if (
    saved.version !== 1 ||
    !saved.preset ||
    typeof saved.chosen !== "boolean" ||
    (saved.owner !== undefined &&
      saved.owner !== null &&
      (typeof saved.owner !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(saved.owner))) ||
    !["avatar", "photo"].includes(saved.mode ?? "")
  )
    throw Error("Invalid saved avatar.");
  const preset = parseAvatarSeed(avatarSeed(saved.preset));
  if (!preset) throw Error("Invalid saved avatar.");
  return {
    version: 1,
    preset,
    chosen: saved.chosen,
    mode: saved.mode!,
    owner: saved.owner ?? null,
  };
}
/** Only an explicitly saved avatar is eligible to leave this device. Photos stay local. */
export function sharedAvatarSeed(identity: AvatarIdentity): string | null {
  return identity.chosen && identity.mode === "avatar"
    ? avatarSeed(identity.preset)
    : null;
}
export function publicationAvatarSeed(
  identity: AvatarIdentity,
  owner: string,
): string | null | undefined {
  return identity.chosen && identity.owner === owner
    ? sharedAvatarSeed(identity)
    : undefined;
}
/** Joining the directory explicitly can bind a pre-signup choice, never another account's. */
export function bindUnboundAvatar(
  identity: AvatarIdentity,
  owner: string,
): AvatarIdentity {
  return identity.chosen && identity.owner === null ? { ...identity, owner } : identity;
}
