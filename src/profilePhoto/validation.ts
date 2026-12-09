import { ProfilePhotoError, type PhotoAsset } from "./core";
export const profilePhotoKey = "breakaway-profile-photo-v1";
export const profilePhotoResetKey = "profile-photo-media";
export const maxProfilePhotoBytes = 10 * 1024 * 1024;
export const ownedPhotoId = (id: unknown): id is string =>
  typeof id === "string" &&
  /^photo-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp|heic)$/i.test(
    id,
  );
export function validatePhotoAsset(asset: PhotoAsset, web: boolean) {
  if (
    !asset ||
    typeof asset.uri !== "string" ||
    !(web ? /^(blob:|data:image\/)/i : /^file:\/\//i).test(asset.uri) ||
    (asset.type && asset.type !== "image") ||
    (asset.mimeType && !/^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(asset.mimeType))
  )
    throw new ProfilePhotoError("invalid");
  if (
    asset.fileSize !== undefined &&
    (!Number.isFinite(asset.fileSize) ||
      asset.fileSize <= 0 ||
      asset.fileSize > maxProfilePhotoBytes)
  )
    throw new ProfilePhotoError("large");
  if (
    [asset.width, asset.height].some(
      (n) => n !== undefined && (!Number.isFinite(n) || n <= 0 || n > 16384),
    ) ||
    (asset.width && asset.height && asset.width * asset.height > 64_000_000)
  )
    throw new ProfilePhotoError("large");
}
/** Inspect actual bytes; a picker filename or MIME string alone is not trusted. */
export function photoFormat(bytes: Uint8Array): "jpg" | "png" | "webp" | "heic" {
  if (!bytes.length || bytes.length > maxProfilePhotoBytes)
    throw new ProfilePhotoError("large");
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value))
    return "png";
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...bytes.slice(start, end));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp" && /^(heic|heix|hevc|hevx|mif1|msf1)$/.test(ascii(8, 12)))
    return "heic";
  throw new ProfilePhotoError("invalid");
}
