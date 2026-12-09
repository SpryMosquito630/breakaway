import type { ImagePickerOptions, ImagePickerResult } from "expo-image-picker";
import { ProfilePhotoError, type PhotoAsset } from "./core";
export function profilePhotoPickerOptions(platform: string): ImagePickerOptions {
  return {
    mediaTypes: ["images"],
    allowsMultipleSelection: false,
    // On iOS, editing selects the legacy UIImagePickerController. Keep PHPicker.
    allowsEditing: platform !== "ios",
    aspect: [1, 1],
    quality: 0.8,
    exif: false,
    base64: false,
  };
}
/** Modern system photo pickers do not require blanket library access. */
export function createProfilePhotoPicker(
  launch: (options: ImagePickerOptions) => Promise<ImagePickerResult>,
  platform = "android",
) {
  return async (): Promise<PhotoAsset | null> => {
    try {
      const result = await launch(profilePhotoPickerOptions(platform));
      return result.canceled ? null : (result.assets?.[0] ?? null);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (/cancel/i.test(code)) return null;
      if (/permission|access|denied/i.test(code))
        throw new ProfilePhotoError("permission");
      throw new ProfilePhotoError("picker");
    }
  };
}
