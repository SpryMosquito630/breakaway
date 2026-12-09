import { ProfilePhotoError, type PhotoDriver } from "./core";
import {
  maxProfilePhotoBytes,
  ownedPhotoId,
  photoFormat,
  validatePhotoAsset,
} from "./validation";
const database = "breakaway-profile-photo";
async function operation<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photos");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Photo storage unavailable"));
  });
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("photos", mode);
    const request = work(transaction.objectStore("photos"));
    transaction.oncomplete = () => {
      db.close();
      resolve(request.result);
    };
    transaction.onerror = transaction.onabort = () => {
      db.close();
      reject(new Error("Photo storage unavailable"));
    };
  });
}
export async function clearProfilePhotoFiles() {
  await operation("readwrite", (store) => store.clear());
}
export const profilePhotoDriver: PhotoDriver = {
  async read() {
    const id = await operation<unknown>("readonly", (store) => store.get("current"));
    if (!ownedPhotoId(id)) return null;
    const blob = await operation<unknown>("readonly", (store) => store.get(id));
    if (!(blob instanceof Blob)) return null;
    return { id, uri: URL.createObjectURL(blob) };
  },
  async prepare(asset) {
    validatePhotoAsset(asset, true);
    // Only the local URI returned from this picker is fetched; remote URLs are rejected.
    const response = await fetch(asset.uri);
    if (!response.ok) throw new ProfilePhotoError("invalid");
    const blob = await response.blob();
    if (!blob.size || blob.size > maxProfilePhotoBytes)
      throw new ProfilePhotoError("large");
    const extension = photoFormat(new Uint8Array(await blob.arrayBuffer()));
    const id = `photo-${crypto.randomUUID()}.${extension}`;
    await operation("readwrite", (store) => store.put(blob, id));
    return { id, uri: URL.createObjectURL(blob) };
  },
  async commit(photo) {
    if (photo && !ownedPhotoId(photo.id)) throw new ProfilePhotoError("invalid");
    if (photo) await operation("readwrite", (store) => store.put(photo.id, "current"));
    else await operation("readwrite", (store) => store.delete("current"));
  },
  async remove(id) {
    if (!ownedPhotoId(id)) throw new ProfilePhotoError("invalid");
    await operation("readwrite", (store) => store.delete(id));
  },
  clear: clearProfilePhotoFiles,
  release(uri) {
    if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
  },
};
