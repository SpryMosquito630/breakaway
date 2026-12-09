import test from "node:test";
import assert from "node:assert/strict";
import {
  createProfilePhotoStore,
  ProfilePhotoError,
  type PhotoAsset,
  type PhotoDriver,
  type ProfilePhoto,
} from "../src/profilePhoto/core";
import {
  maxProfilePhotoBytes,
  ownedPhotoId,
  photoFormat,
  validatePhotoAsset,
} from "../src/profilePhoto/validation";
import {
  createProfilePhotoPicker,
  profilePhotoPickerOptions,
} from "../src/profilePhoto/pickerCore";
const old = {
  id: "photo-12345678-1234-4321-1234-123456789abc.jpg",
  uri: "file:///owned/old.jpg",
};
const next = {
  id: "photo-22345678-1234-4321-1234-123456789abc.jpg",
  uri: "file:///owned/new.jpg",
};
const asset: PhotoAsset = {
  uri: "file:///picker/image.jpg",
  type: "image",
  mimeType: "image/jpeg",
  width: 100,
  height: 100,
  fileSize: 100,
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
function harness(pick: () => Promise<PhotoAsset | null> = async () => asset) {
  let persisted: ProfilePhoto | null = old;
  const files = new Set([old.id]);
  const events: string[] = [];
  const driver: PhotoDriver = {
    read: async () => persisted,
    prepare: async () => {
      events.push("prepare");
      files.add(next.id);
      return next;
    },
    commit: async (photo) => {
      events.push("commit:" + (photo?.id ?? "none"));
      persisted = photo;
    },
    remove: async (id) => {
      events.push("remove:" + id);
      files.delete(id);
    },
    clear: async () => {
      events.push("clear");
      persisted = null;
      files.clear();
    },
    release: (uri) => events.push("release:" + uri),
  };
  const store = createProfilePhotoStore(driver, pick);
  return { store, driver, files, events, saved: () => persisted };
}
test("picker cancellation and denied access preserve the old photo and files", async () => {
  const h = harness(async () => null);
  await h.store.load();
  await h.store.choose();
  assert.equal(h.saved(), old);
  assert.deepEqual([...h.files], [old.id]);
  assert.equal(h.store.getSnapshot().busy, false);
  const denied = harness(async () => {
    throw new ProfilePhotoError("permission");
  });
  await denied.store.load();
  await denied.store.choose();
  assert.equal(denied.saved(), old);
  assert.equal(denied.store.getSnapshot().error, "permission");
});
test("a failed copy or commit preserves the old photo, cleans the prepared copy, and can retry", async () => {
  const h = harness();
  await h.store.load();
  const prepare = h.driver.prepare;
  h.driver.prepare = async () => {
    throw Error("copy failed");
  };
  await h.store.choose();
  assert.equal(h.saved(), old);
  assert.deepEqual([...h.files], [old.id]);
  h.driver.prepare = prepare;
  const commit = h.driver.commit;
  h.driver.commit = async () => {
    throw Error("disk full");
  };
  await h.store.choose();
  assert.equal(h.saved(), old);
  assert.equal(h.store.getSnapshot().photo, old);
  assert.deepEqual([...h.files], [old.id]);
  h.driver.commit = commit;
  await h.store.choose();
  assert.equal(h.saved(), next);
  assert.deepEqual([...h.files], [next.id]);
  assert.ok(h.events.indexOf("commit:" + next.id) < h.events.indexOf("remove:" + old.id));
});
test("individual removal clears only photo storage and failed metadata removal retains it", async () => {
  const h = harness();
  await h.store.load();
  const commit = h.driver.commit;
  h.driver.commit = async () => {
    throw Error("write failed");
  };
  await h.store.remove();
  assert.equal(h.saved(), old);
  assert.equal(h.store.getSnapshot().photo, old);
  h.driver.commit = commit;
  await h.store.remove();
  assert.equal(h.saved(), null);
  assert.equal(h.store.getSnapshot().photo, null);
  assert.equal(h.files.size, 0);
});
test("reset fences a picker which returns late", async () => {
  const picker = deferred<PhotoAsset | null>();
  const h = harness(() => picker.promise);
  await h.store.load();
  const choosing = h.store.choose();
  await h.store.reset();
  picker.resolve(asset);
  await choosing;
  assert.equal(h.saved(), null);
  assert.equal(h.files.size, 0);
  assert.equal(h.store.getSnapshot().photo, null);
  assert.ok(!h.events.includes("prepare"));
});
test("reset during preparation cleans late owned files and cannot resurrect the photo", async () => {
  const prepared = deferred<ProfilePhoto>();
  const started = deferred<void>();
  const h = harness();
  await h.store.load();
  h.driver.prepare = async () => {
    h.files.add(next.id);
    started.resolve();
    return prepared.promise;
  };
  const choosing = h.store.choose();
  await started.promise;
  const reset = h.store.reset();
  prepared.resolve(next);
  await Promise.all([choosing, reset]);
  assert.equal(h.saved(), null);
  assert.equal(h.files.size, 0);
  assert.equal(h.store.getSnapshot().photo, null);
});
test("unmount cancellation during commit restores the previous reference and removes the new copy", async () => {
  const committing = deferred<void>();
  const unblock = deferred<void>();
  const h = harness();
  await h.store.load();
  const commit = h.driver.commit;
  h.driver.commit = async (photo) => {
    if (photo === next) {
      committing.resolve();
      await unblock.promise;
    }
    await commit(photo);
  };
  const choosing = h.store.choose();
  await committing.promise;
  h.store.cancelPending();
  unblock.resolve();
  await choosing;
  assert.equal(h.saved(), old);
  assert.equal(h.store.getSnapshot().photo, old);
  assert.deepEqual([...h.files], [old.id]);
  assert.equal(h.store.getSnapshot().busy, false);
});
test("failed reset is reported, retains the current photo and can retry", async () => {
  const h = harness();
  await h.store.load();
  const clear = h.driver.clear;
  h.driver.clear = async () => {
    throw Error("locked");
  };
  await assert.rejects(h.store.reset());
  assert.equal(h.store.getSnapshot().photo, old);
  h.driver.clear = clear;
  await h.store.reset();
  assert.equal(h.saved(), null);
});
test("file boundaries reject remote URIs, unsafe IDs, oversized files and forged image content", () => {
  assert.ok(ownedPhotoId(old.id));
  for (const id of [
    "../photo.jpg",
    "file:///outside/photo.jpg",
    "photo-foo.jpg",
    "../../private/data",
  ])
    assert.equal(ownedPhotoId(id), false);
  for (const uri of [
    "https://example.com/photo.jpg",
    "content://outside/photo.jpg",
    "javascript:alert(1)",
  ])
    assert.throws(() => validatePhotoAsset({ ...asset, uri }, false));
  assert.throws(() =>
    validatePhotoAsset({ ...asset, fileSize: maxProfilePhotoBytes + 1 }, false),
  );
  assert.throws(() => validatePhotoAsset({ ...asset, mimeType: "image/svg+xml" }, false));
  assert.throws(() => photoFormat(new Uint8Array([60, 115, 118, 103])));
  assert.equal(photoFormat(new Uint8Array([255, 216, 255, 224])), "jpg");
  assert.equal(photoFormat(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])), "png");
  validatePhotoAsset({ ...asset, uri: "blob:http://localhost/photo" }, true);
});
test("system picker requests one image, square editing, no EXIF; cancellation/permission errors are distinct", async () => {
  const pick = createProfilePhotoPicker(async (options) => {
    assert.deepEqual(options.mediaTypes, ["images"]);
    assert.equal(options.allowsMultipleSelection, false);
    assert.equal(options.allowsEditing, true);
    assert.deepEqual(options.aspect, [1, 1]);
    assert.equal(options.exif, false);
    return { canceled: true, assets: null };
  });
  assert.equal(await pick(), null);
  await assert.rejects(
    createProfilePhotoPicker(async () => {
      throw { code: "E_PERMISSION_DENIED" };
    })(),
    (error: unknown) => error instanceof ProfilePhotoError && error.code === "permission",
  );
  assert.equal(
    await createProfilePhotoPicker(async () => {
      throw { code: "E_PICKER_CANCELLED" };
    })(),
    null,
  );
});

test("failed owned-file removal restores the pointer and keeps the photo removable on retry", async () => {
  const h = harness();
  await h.store.load();
  const remove = h.driver.remove;
  h.driver.remove = async () => {
    throw Error("file locked");
  };
  await h.store.remove();
  assert.equal(h.saved(), old);
  assert.equal(h.store.getSnapshot().photo, old);
  assert.equal(h.store.getSnapshot().error, "removeError");
  assert.deepEqual([...h.files], [old.id]);
  h.driver.remove = remove;
  await h.store.remove();
  assert.equal(h.saved(), null);
  assert.equal(h.store.getSnapshot().photo, null);
  assert.equal(h.files.size, 0);
});

test("iOS opens the modern single-photo picker; Android keeps square editing", async () => {
  assert.equal(profilePhotoPickerOptions("ios").allowsEditing, false);
  assert.equal(profilePhotoPickerOptions("android").allowsEditing, true);
  assert.deepEqual(profilePhotoPickerOptions("android").aspect, [1, 1]);
  await createProfilePhotoPicker(async (options) => {
    assert.equal(options.allowsEditing, false);
    assert.equal(options.allowsMultipleSelection, false);
    assert.deepEqual(options.mediaTypes, ["images"]);
    return { canceled: true, assets: null };
  }, "ios")();
});

test("uncropped 48 MP photos are accepted while 64 MP, 16k dimension and 10 MB bounds remain", () => {
  validatePhotoAsset({ ...asset, width: 8064, height: 6048 }, false);
  validatePhotoAsset({ ...asset, width: 8000, height: 8000 }, false);
  assert.throws(() => validatePhotoAsset({ ...asset, width: 8192, height: 8192 }, false));
  assert.throws(() => validatePhotoAsset({ ...asset, width: 16385, height: 10 }, false));
  assert.throws(() =>
    validatePhotoAsset(
      { ...asset, width: 8064, height: 6048, fileSize: maxProfilePhotoBytes + 1 },
      false,
    ),
  );
});
