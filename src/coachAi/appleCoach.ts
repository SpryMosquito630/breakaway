import { utf8Bytes } from "./memory";

export type AppleCoachStatus =
  "available" | "unsupported" | "disabled" | "notReady" | "unavailable";
export type AppleCoachAvailability = { status: AppleCoachStatus; reason?: string };
export type AppleCoachInput = { instructions: string; prompt: string };
export type AppleCoachBridge = {
  getAvailabilityAsync(): Promise<AppleCoachAvailability>;
  generateAsync(
    input: AppleCoachInput & { requestId: string },
  ): Promise<{ text: string }>;
  cancel(requestId: string): Promise<void>;
};
export type AppleCoachFailure =
  "unavailable" | "questionTooLong" | "invalidReply" | "failed" | "cancelled" | "safety";
export class AppleCoachError extends Error {
  constructor(public readonly code: AppleCoachFailure) {
    super(code);
    this.name = "AppleCoachError";
  }
}
const statuses: readonly string[] = [
  "available",
  "unsupported",
  "disabled",
  "notReady",
  "unavailable",
];
let nextRequest = 0;

/** Local bridge only. No transport, authentication, pairing or provider fallback. */
export class AppleCoachRunner {
  private active: AbortController | null = null;
  constructor(private readonly resolve: () => AppleCoachBridge | null) {}
  get busy() {
    return this.active !== null;
  }
  async availability(): Promise<AppleCoachAvailability> {
    try {
      const bridge = this.resolve();
      if (!bridge) return { status: "unavailable", reason: "nativeModuleMissing" };
      const value = await bridge.getAvailabilityAsync();
      return value && statuses.includes(value.status)
        ? { status: value.status, reason: value.reason }
        : { status: "unavailable" };
    } catch {
      return { status: "unavailable" };
    }
  }
  cancel() {
    this.active?.abort();
    this.active = null;
  }
  async run(input: AppleCoachInput): Promise<string> {
    this.cancel();
    if (!input.prompt.trim() || utf8Bytes(input.prompt) > 1800)
      throw new AppleCoachError("questionTooLong");
    if (utf8Bytes(input.instructions) > 3600) throw new AppleCoachError("failed");
    const bridge = this.resolve();
    if (!bridge) throw new AppleCoachError("unavailable");
    const controller = new AbortController();
    this.active = controller;
    const requestId = `apple-coach-${Date.now()}-${++nextRequest}`;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let onAbort: (() => void) | undefined;
    const stopped = new Promise<never>((_, reject) => {
      onAbort = () => {
        void bridge.cancel(requestId).catch(() => {});
        reject(new AppleCoachError("cancelled"));
      };
      controller.signal.addEventListener("abort", onAbort, { once: true });
      timeout = setTimeout(() => controller.abort(), 45000);
    });
    try {
      const task = async () => {
        const availability = await bridge.getAvailabilityAsync();
        if (controller.signal.aborted) throw new AppleCoachError("cancelled");
        if (availability.status !== "available") throw new AppleCoachError("unavailable");
        const result = await bridge.generateAsync({ ...input, requestId });
        if (controller.signal.aborted) throw new AppleCoachError("cancelled");
        if (
          typeof result?.text !== "string" ||
          !result.text.trim() ||
          result.text.length > 1400 ||
          result.text.trim().split(/\s+/u).length > 120
        )
          throw new AppleCoachError("invalidReply");
        return result.text.trim();
      };
      return await Promise.race([task(), stopped]);
    } catch (error) {
      if (error instanceof AppleCoachError) throw error;
      const code =
        error && typeof error === "object" && "code" in error ? error.code : undefined;
      if (code === "ERR_APPLE_COACH_SAFETY") throw new AppleCoachError("safety");
      if (code === "ERR_APPLE_COACH_UNAVAILABLE")
        throw new AppleCoachError("unavailable");
      if (code === "ERR_APPLE_COACH_CANCELLED") throw new AppleCoachError("cancelled");
      throw new AppleCoachError("failed");
    } finally {
      clearTimeout(timeout);
      if (onAbort) controller.signal.removeEventListener("abort", onAbort);
      if (this.active === controller) this.active = null;
    }
  }
}
