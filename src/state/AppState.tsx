import { normalizePlayerCardStartingStats } from "../domain/playerCardRatings";
import { trainingLifetime } from "../social/lifetimeStores";
import { achievementRelevantTransition } from "../social/lifetimeCore";
import { millisecondsUntilTomorrow } from "../domain/sessionTime";
import { useLocale } from "../i18n/LocaleProvider";
import { combinedCatalog } from "../domain/training";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useSyncExternalStore,
} from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { practiceLifecycle } from "../domain/practiceClock";
import {
  allowBackgroundPractice,
  backgroundPracticeAllowed,
  onPracticeNotificationFailure,
  practiceNotifications,
} from "../notifications/practiceNative";
import { drills } from "../data/drills";
import { createAppStoreCore } from "./appStoreCore";
import { recordDiagnostic } from "../diagnostics/state";
import { trainingDiagnosticEvents } from "../diagnostics/trainingEvents";
import { coachPermissionStore } from "../coachAi/permissionStore";
import {
  createPracticePreviewStore,
  practicePreviewDrill,
} from "../domain/practicePreview";

type Store = ReturnType<typeof createAppStoreCore>;
type ContextValue = ReturnType<Store["getSnapshot"]> & {
  practicePreview?: boolean;
  catalog: import("../domain/model").Drill[];
  update: Store["update"];
  reset: Store["reset"];
  exportRecoveryRaw: Store["exportRecoveryRaw"];
  restoreTrainingBackup: Store["restoreTrainingBackup"];
  listTrainingRecoveryCopies: Store["listTrainingRecoveryCopies"];
  readTrainingRecoveryCopy: Store["readTrainingRecoveryCopy"];
  startFreshPreservingBackup: Store["startFreshPreservingBackup"];
  retry: () => void;
  checkpointActive: Store["checkpointActive"];
  savedData: import("../domain/model").AppData;
  lifetimeClock: Date;
  backgroundClockMessage: string;
  backgroundClockBusy: boolean;
  setBackgroundPractice: (enabled: boolean) => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);

/** Shares Practice's interface, but never mounts AppProvider or its persistence effects. */
export function PracticePreviewProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => createPracticePreviewStore());
  const data = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  const unavailable = async (): Promise<never> => {
    throw new Error("Saved training is unavailable in a preview.");
  };
  return (
    <Context.Provider
      value={{
        data,
        savedData: data,
        loading: false,
        recovery: false,
        error: null,
        practicePreview: true,
        catalog: [practicePreviewDrill],
        lifetimeClock: new Date(0),
        backgroundClockMessage: "",
        backgroundClockBusy: false,
        setBackgroundPractice: unavailable,
        update: store.update,
        checkpointActive: store.checkpointActive,
        reset: unavailable,
        exportRecoveryRaw: unavailable,
        restoreTrainingBackup: unavailable,
        listTrainingRecoveryCopies: unavailable,
        readTrainingRecoveryCopy: unavailable,
        startFreshPreservingBackup: unavailable,
        retry: () => {},
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function AppProvider({ children }: { children: React.ReactNode }) {
  const { locale } = useLocale();
  const [savedData, setSavedData] = useState<import("../domain/model").AppData | null>(
    null,
  );
  const [store] = useState(() =>
    createAppStoreCore(AsyncStorage, {
      onAgeTransition: (_before, after) => {
        coachPermissionStore.scopeAge(after.profile.ageBand, true);
      },
      onCommittedRestore: (after) => {
        setSavedData(after);
        return trainingLifetime.record(after, combinedCatalog(drills, after));
      },
      onPersistedTransition: (before, after) => {
        setSavedData(after);
        for (const event of trainingDiagnosticEvents(before, after))
          void recordDiagnostic(event).catch(() => {});
        if (achievementRelevantTransition(before, after))
          return trainingLifetime.record(after, combinedCatalog(drills, after));
      },
    }),
  );
  const [lifetimeClock, setLifetimeClock] = useState(() => new Date());
  const [backgroundClockMessage, setBackgroundClockMessage] = useState("");
  const [backgroundClockBusy, setBackgroundClockBusy] = useState(false);
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  const catalog = useMemo(
    () => combinedCatalog(drills, snapshot.data),
    [snapshot.data.customDrills],
  );
  useEffect(() => {
    const refresh = () => setLifetimeClock(new Date());
    const timer = setTimeout(
      refresh,
      Math.min(60000, millisecondsUntilTomorrow(new Date()) + 50),
    );
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [lifetimeClock]);
  useEffect(() => {
    if (snapshot.loading || snapshot.recovery || snapshot.error) return;
    if (normalizePlayerCardStartingStats(snapshot.data) !== snapshot.data)
      store.update(normalizePlayerCardStartingStats);
  }, [snapshot.loading, snapshot.recovery, snapshot.error, snapshot.data, store]);
  useEffect(() => {
    if (snapshot.loading || snapshot.recovery) return;
    const persisted = store.getPersistedData();
    setSavedData(persisted);
  }, [snapshot.loading, snapshot.recovery, snapshot.data.onboarded, store]);
  useEffect(() => {
    if (snapshot.loading || snapshot.recovery) return;
    const persisted = store.getPersistedData();
    if (persisted.onboarded)
      void trainingLifetime
        .record(persisted, combinedCatalog(drills, persisted), new Date())
        .catch(() => {});
  }, [
    snapshot.loading,
    snapshot.recovery,
    snapshot.data.onboarded,
    lifetimeClock,
    store,
  ]);
  useEffect(() => {
    void store.load();
  }, [store]);
  useEffect(() => {
    const current = store.getSnapshot();
    if (!current.loading && !current.recovery && current.data.onboarded)
      coachPermissionStore.scopeAge(current.data.profile.ageBand);
  }, [
    snapshot.loading,
    snapshot.recovery,
    snapshot.data.onboarded,
    snapshot.data.profile.ageBand,
  ]);
  useEffect(() => {
    const verifyPermission = async () => {
      if (!store.getData().backgroundPractice && !store.getData().active?.backgroundClock)
        return;
      let allowed = false;
      try {
        allowed = await backgroundPracticeAllowed();
      } catch {
        /* Foreground fallback. */
      }
      if (!allowed) {
        store.update((s) => ({
          ...s,
          backgroundPractice: false,
          active: s.active
            ? {
                ...practiceLifecycle(s.active, false),
                backgroundClock: false,
                running: false,
              }
            : null,
        }));
        setBackgroundClockMessage(
          "Notifications are unavailable. Practice pauses when you leave the app. Allow notifications in device Settings to enable background practice.",
        );
      }
    };
    if (!snapshot.loading && !snapshot.recovery) void verifyPermission();
    const sub = AppState.addEventListener("change", (status) => {
      if (store.getData().active?.running)
        store.update((s) => ({
          ...s,
          active: s.active ? practiceLifecycle(s.active, status === "active") : null,
        }));
      if (status === "active") void verifyPermission();
    });
    return () => sub.remove();
  }, [store, snapshot.loading, snapshot.recovery]);
  useEffect(() => {
    const stopListening = onPracticeNotificationFailure(() => {
      setBackgroundClockMessage(
        "The end alert could not be updated. Practice is paused and background practice is off. An older alert may remain; check device notification settings before trying again.",
      );
      const data = store.getData();
      // A failing cancellation during fallback must not publish another identical update forever.
      if (data.backgroundPractice || data.active?.backgroundClock)
        store.update((s) => ({
          ...s,
          backgroundPractice: false,
          active: s.active
            ? {
                ...practiceLifecycle(s.active, false),
                backgroundClock: false,
                running: false,
              }
            : null,
        }));
    });
    const sync = () => {
      const state = store.getSnapshot();
      if (!state.loading && !state.recovery)
        void practiceNotifications.sync(store.getData().active, locale);
    };
    sync();
    const unsubscribe = store.subscribe(sync);
    return () => {
      unsubscribe();
      stopListening();
    };
  }, [store, locale]);
  const setBackgroundPractice = async (enabled: boolean) => {
    if (backgroundClockBusy) return;
    const sessionId = store.getData().active?.id;
    setBackgroundClockBusy(true);
    try {
      if (enabled && !(await allowBackgroundPractice(locale))) {
        setBackgroundClockMessage(
          "Notifications are unavailable. Practice pauses when you leave the app. Allow notifications in device Settings to enable background practice.",
        );
        return;
      }
      if (store.getData().active?.id !== sessionId) return;
      store.update((s) => ({ ...s, backgroundPractice: enabled }));
      setBackgroundClockMessage("");
    } catch {
      setBackgroundClockMessage(
        "Background practice could not be enabled. Practice will pause when you leave the app.",
      );
    } finally {
      setBackgroundClockBusy(false);
    }
  };
  return (
    <Context.Provider
      value={{
        ...snapshot,
        catalog,
        lifetimeClock,
        savedData: savedData ?? store.getPersistedData(),
        backgroundClockMessage,
        backgroundClockBusy,
        setBackgroundPractice,
        update: store.update,
        reset: store.reset,
        exportRecoveryRaw: store.exportRecoveryRaw,
        restoreTrainingBackup: store.restoreTrainingBackup,
        listTrainingRecoveryCopies: store.listTrainingRecoveryCopies,
        readTrainingRecoveryCopy: store.readTrainingRecoveryCopy,
        startFreshPreservingBackup: store.startFreshPreservingBackup,
        retry: () => {
          void store.retry();
        },
        checkpointActive: store.checkpointActive,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw Error("Missing AppProvider");
  return value;
}
