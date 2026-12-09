import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { ProfilePhotoError, type PhotoDriver } from "./core";
import {
  maxProfilePhotoBytes,
  ownedPhotoId,
  photoFormat,
  profilePhotoKey,
  validatePhotoAsset,
} from "./validation";
const root = () => new Directory(Paths.document, "breakaway-profile-photo");
const ownedFile = (id: string) => {
  if (!ownedPhotoId(id)) throw new ProfilePhotoError("invalid");
  return new File(root(), id);
};
export async function clearProfilePhotoFiles() {
  await AsyncStorage.removeItem(profilePhotoKey);
  if (root().exists) root().delete();
}
export const profilePhotoDriver: PhotoDriver = {
  async read() {
    const id = await AsyncStorage.getItem(profilePhotoKey);
    if (!ownedPhotoId(id)) return null;
    const file = ownedFile(id);
    return file.exists ? { id, uri: file.uri } : null;
  },
  async prepare(asset) {
    validatePhotoAsset(asset, false);
    const source = new File(asset.uri);
    if (!source.exists || !source.size || source.size > maxProfilePhotoBytes)
      throw new ProfilePhotoError("large");
    const bytes = await source.bytes();
    const extension = photoFormat(bytes);
    const id = `photo-${randomUUID()}.${extension}`;
    root().create({ intermediates: true, idempotent: true });
    const file = ownedFile(id);
    try {
      file.create();
      file.write(bytes);
      return { id, uri: file.uri };
    } catch (error) {
      if (file.exists) file.delete();
      throw error;
    }
  },
  async commit(photo) {
    if (photo) {
      if (!ownedPhotoId(photo.id)) throw new ProfilePhotoError("invalid");
      await AsyncStorage.setItem(profilePhotoKey, photo.id);
    } else await AsyncStorage.removeItem(profilePhotoKey);
  },
  async remove(id) {
    const file = ownedFile(id);
    if (file.exists) file.delete();
  },
  clear: clearProfilePhotoFiles,
  release() {},
};
