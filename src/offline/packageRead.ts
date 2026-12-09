import { checkCancelled, MAX_PACKAGE_MEDIA_BYTES } from "./packageBuilder";
export async function readBoundedResponse(
  response: Response,
  expectedBytes: number,
  signal?: AbortSignal,
) {
  if (!response.ok)
    throw Error("A bundled file could not be read. Reload the app, then retry.");
  if (expectedBytes <= 0 || expectedBytes > MAX_PACKAGE_MEDIA_BYTES)
    throw Error("Invalid bundled file size.");
  const header = response.headers.get("content-length");
  if (header && Number(header) !== expectedBytes)
    throw Error("A bundled file has the wrong size. Reload the app, then retry.");
  if (!response.body)
    throw Error("This browser cannot stream the package files. Try a current browser.");
  const reader = response.body.getReader();
  const abort = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener("abort", abort, { once: true });
  const output = new Uint8Array(expectedBytes);
  let offset = 0;
  try {
    checkCancelled(signal);
    while (true) {
      const { done, value } = await reader.read();
      checkCancelled(signal);
      if (done) break;
      if (offset + value.length > expectedBytes)
        throw Error("A bundled file exceeded its allowed size.");
      output.set(value, offset);
      offset += value.length;
    }
    if (offset !== expectedBytes)
      throw Error("A bundled file was incomplete. Reload the app, then retry.");
    return output;
  } finally {
    signal?.removeEventListener("abort", abort);
    try {
      await reader.cancel();
    } catch {}
    reader.releaseLock();
  }
}
