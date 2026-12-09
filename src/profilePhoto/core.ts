export type PhotoAsset = {
  uri: string;
  type?: string | null;
  mimeType?: string | null;
  fileSize?: number;
  width?: number;
  height?: number;
};
export type ProfilePhoto = { id: string; uri: string };
export type PhotoError =
  | "read"
  | "picker"
  | "permission"
  | "invalid"
  | "large"
  | "save"
  | "removeError"
  | "cleanup"
  | "reset";
export class ProfilePhotoError extends Error {
  constructor(public code: PhotoError) {
    super(code);
  }
}
export type PhotoDriver = {
  read(): Promise<ProfilePhoto | null>;
  prepare(asset: PhotoAsset): Promise<ProfilePhoto>;
  commit(photo: ProfilePhoto | null): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
  release(uri: string): void;
};
export type PhotoSnapshot = {
  photo: ProfilePhoto | null;
  ready: boolean;
  busy: boolean;
  error: PhotoError | null;
};
export type PhotoPicker = () => Promise<PhotoAsset | null>;

/** Persist before publishing; fence pending picker/media work when cancelled or reset. */
export function createProfilePhotoStore(driver: PhotoDriver, pick: PhotoPicker) {
  let state: PhotoSnapshot = { photo: null, ready: false, busy: false, error: null };
  let epoch = 0;
  let choosing: number | null = null;
  let tail: Promise<unknown> = Promise.resolve();
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: Partial<PhotoSnapshot>) => {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  };
  const queue = <T>(work: () => Promise<T>) => {
    const result = tail.then(work);
    tail = result.catch(() => {});
    return result;
  };
  const release = (photo: ProfilePhoto | null) => {
    if (photo) driver.release(photo.uri);
  };
  function load() {
    if (loading) return loading;
    if (state.ready && state.error !== "read") return Promise.resolve();
    const generation = epoch;
    loading = queue(async () => {
      try {
        const photo = await driver.read();
        if (generation !== epoch) {
          release(photo);
          return;
        }
        release(state.photo);
        publish({ photo, ready: true, error: null });
      } catch {
        if (generation === epoch) publish({ ready: true, error: "read" });
      }
    }).finally(() => {
      loading = null;
    });
    return loading;
  }
  async function discard(photo: ProfilePhoto) {
    release(photo);
    await driver.remove(photo.id);
  }
  async function choose() {
    if (!state.ready || state.busy || state.error === "read") return;
    const generation = epoch;
    choosing = generation;
    publish({ busy: true, error: null });
    let asset: PhotoAsset | null = null;
    try {
      // Must open synchronously from the user's gesture, especially on web.
      asset = await pick();
      if (!asset || generation !== epoch) return;
      const chosenAsset = asset;
      await queue(async () => {
        if (generation !== epoch) return;
        let prepared: ProfilePhoto | null = null;
        let committed = false;
        const previous = state.photo;
        try {
          prepared = await driver.prepare(chosenAsset);
          if (generation !== epoch) {
            await discard(prepared);
            return;
          }
          await driver.commit(prepared);
          committed = true;
          if (generation !== epoch) {
            // Unmount cancellation restores the old reference; a queued reset then clears it.
            await driver.commit(previous);
            await discard(prepared);
            return;
          }
          publish({ photo: prepared, error: null });
          release(previous);
          if (previous) {
            try {
              await driver.remove(previous.id);
            } catch {
              publish({ error: "cleanup" });
            }
          }
        } catch (error) {
          if (prepared && !committed) {
            try {
              await discard(prepared);
            } catch {
              /* Owned orphan is removed by reset. */
            }
          }
          if (generation === epoch)
            publish({ error: error instanceof ProfilePhotoError ? error.code : "save" });
        }
      });
    } catch (error) {
      if (generation === epoch)
        publish({ error: error instanceof ProfilePhotoError ? error.code : "picker" });
    } finally {
      if (asset) driver.release(asset.uri);
      if (choosing === generation) choosing = null;
      if (generation === epoch) publish({ busy: false });
    }
  }
  async function remove() {
    if (!state.ready || state.busy || state.error === "read") return;
    const generation = epoch;
    publish({ busy: true, error: null });
    await queue(async () => {
      if (generation !== epoch) return;
      const previous = state.photo;
      let referenceCleared = false;
      try {
        await driver.commit(null);
        referenceCleared = true;
        if (generation !== epoch) {
          await driver.commit(previous);
          return;
        }
        if (previous) await driver.remove(previous.id);
        if (generation === epoch) {
          publish({ photo: null });
          release(previous);
        }
      } catch {
        if (referenceCleared) {
          try {
            await driver.commit(previous);
          } catch {
            /* Keep the previous UI retryable. */
          }
        }
        if (generation === epoch) publish({ error: "removeError" });
      } finally {
        if (generation === epoch) publish({ busy: false });
      }
    });
  }
  function cancelPending() {
    if (choosing !== null) {
      epoch++;
      choosing = null;
      publish({ busy: false });
    }
  }
  function reset() {
    epoch++;
    choosing = null;
    const generation = epoch;
    publish({ busy: true, error: null });
    return queue(async () => {
      try {
        await driver.clear();
        release(state.photo);
        if (generation === epoch)
          publish({ photo: null, ready: true, busy: false, error: null });
      } catch {
        if (generation === epoch) publish({ busy: false, error: "reset" });
        throw new ProfilePhotoError("reset");
      }
    });
  }
  return {
    load,
    choose,
    remove,
    reset,
    cancelPending,
    clearError: () => publish({ error: null }),
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
