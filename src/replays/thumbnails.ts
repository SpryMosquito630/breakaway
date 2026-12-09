import { createVideoPlayer, type VideoThumbnail } from "expo-video";
import { replays } from "./storage";
import { createReplayThumbnailCache, thumbnailAbortError } from "./thumbnailCache";

export type ReplayThumbnailSource = VideoThumbnail;
export const replayThumbnails = createReplayThumbnailCache<VideoThumbnail>(
  async (id, signal) => {
    const release = replays.retain(id);
    let uri: string | null = null;
    let player: ReturnType<typeof createVideoPlayer> | null = null;
    let released = false;
    const releasePlayer = () => {
      if (!released && player) {
        released = true;
        try {
          player.release();
        } catch {}
      }
    };
    let removeStatus = () => {};
    let cancel = () => {};
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      uri = await replays.open(id);
      if (signal.aborted) return null;
      player = createVideoPlayer(null);
      player.muted = true;
      const currentPlayer = player;
      // Install rejection and its race together, after the saved file has opened.
      const canceled = new Promise<never>((_, reject) => {
        cancel = () => {
          releasePlayer();
          reject(thumbnailAbortError());
        };
      });
      signal.addEventListener("abort", cancel, { once: true });
      timeout = setTimeout(cancel, 8000);
      const work = async () => {
        let settleReady = (_status: string) => {};
        const ready = new Promise<boolean>((resolve) => {
          settleReady = (status) => {
            if (status === "readyToPlay" || status === "error") {
              removeStatus();
              resolve(status === "readyToPlay");
            }
          };
        });
        const subscription = currentPlayer.addListener("statusChange", (event) =>
          settleReady(event.status),
        );
        let listening = true;
        removeStatus = () => {
          if (listening) {
            listening = false;
            subscription.remove();
          }
        };
        // iOS replaceAsync can resolve before the new AVPlayerItem is installed.
        await currentPlayer.replaceAsync(uri);
        settleReady(currentPlayer.status);
        if (!(await ready)) throw new Error("No thumbnail available.");
        if (signal.aborted || released) return null;
        // Exact time zero can precede the first decodable frame in an edited clip.
        const time =
          Number.isFinite(currentPlayer.duration) && currentPlayer.duration > 0
            ? Math.min(0.5, currentPlayer.duration / 2)
            : 0;
        const [thumbnail] = await currentPlayer.generateThumbnailsAsync(time, {
          maxWidth: 240,
          maxHeight: 180,
        });
        if (signal.aborted || released) {
          try {
            thumbnail?.release();
          } catch {}
          return null;
        }
        return thumbnail ?? null;
      };
      return await Promise.race([work(), canceled]);
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      removeStatus();
      releasePlayer();
      try {
        if (uri) replays.release(uri);
      } finally {
        release();
      }
    }
  },
  (image) => {
    try {
      image.release();
    } catch {}
  },
);
