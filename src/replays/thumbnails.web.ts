import { replays } from "./storage";
import { createReplayThumbnailCache, thumbnailAbortError } from "./thumbnailCache";

export type ReplayThumbnailSource = string;
export const replayThumbnails = createReplayThumbnailCache<string>(
  async (id, signal) => {
    const release = replays.retain(id);
    let uri: string | null = null;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    let cancel = () => {};
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      uri = await replays.open(id);
      if (signal.aborted) return null;
      await new Promise<void>((resolve, reject) => {
        cancel = () => reject(thumbnailAbortError());
        signal.addEventListener("abort", cancel, { once: true });
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error("No thumbnail available."));
        timeout = setTimeout(cancel, 8000);
        video.src = uri!;
        video.load();
      });
      if (signal.aborted || !video.videoWidth || !video.videoHeight) return null;
      const ratio = Math.min(240 / video.videoWidth, 180 / video.videoHeight, 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(video.videoWidth * ratio));
      canvas.height = Math.max(1, Math.round(video.videoHeight * ratio));
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.75),
      );
      return !signal.aborted && blob ? URL.createObjectURL(blob) : null;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      video.onloadeddata = null;
      video.onerror = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
      if (uri) replays.release(uri);
      release();
    }
  },
  (uri) => URL.revokeObjectURL(uri),
);
