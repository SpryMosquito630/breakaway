import { createLocalStore } from "../features/localStore";
import { initialDiagnostics, restoreDiagnostics } from "./domain";
import { createDiagnosticsController } from "./controller";
export const diagnosticsStore = createLocalStore({
  key: "breakaway-local-diagnostics-v1",
  initial: initialDiagnostics,
  restore: restoreDiagnostics,
});
const controller = createDiagnosticsController(diagnosticsStore);
/** Payload-free by design. Awaiting this is optional and never blocks training. */
export const recordDiagnostic = controller.record;
export const readDiagnostics = controller.read;
export const setDiagnosticsEnabled = controller.setEnabled;
export const clearDiagnostics = controller.clear;
export const exportDiagnostics = () => controller.export();
