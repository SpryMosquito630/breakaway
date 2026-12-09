export type AnalysisRequestEvent =
  "analysis.requested" | "analysis.completed" | "analysis.failed" | "analysis.cancelled";
/** An auth/validation failure before dispatch is not an analysis request. */
export async function runAnalysisRequest<T>(options: {
  signal: AbortSignal;
  enabled: boolean;
  perform: (dispatched: () => void) => Promise<T>;
  accept: (value: T) => T;
  record: (event: AnalysisRequestEvent) => void;
}) {
  let started = false;
  const emit = (event: AnalysisRequestEvent) => {
    try {
      options.record(event);
    } catch {
      /* Diagnostics cannot change request behavior. */
    }
  };
  try {
    const value = await options.perform(() => {
      if (options.enabled && !started) {
        started = true;
        emit("analysis.requested");
      }
    });
    if (options.signal.aborted)
      throw Object.assign(new Error("Request stopped."), { name: "AbortError" });
    const accepted = options.accept(value);
    if (started) emit("analysis.completed");
    return accepted;
  } catch (error) {
    if (started) emit(options.signal.aborted ? "analysis.cancelled" : "analysis.failed");
    throw error;
  }
}
