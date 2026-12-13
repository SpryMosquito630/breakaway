import type { AgeBand } from "../domain/model";

export const COACH_PERMISSION_KEY = "breakaway-coach-openai-permission-v1";
export const COACH_DECLARATION_VERSION = "on-device-openai-2026-12-v1";
export const GUARDIAN_DECLARATION_VERSION = "on-device-parent-2026-12-v1";
export const COACH_PERMISSION_POLICY = "openai-coach-saved-training-2026-12-v2";
export type CoachPermission = {
  version: 2;
  provider: "openai";
  policy: typeof COACH_PERMISSION_POLICY;
  ageBand: "adult" | "13to17";
  decision: "allowed" | "declined";
  declarant: "self" | "declared_parent_guardian" | "none";
  accountId?: string;
  savedTrainingAllowed?: boolean;
  coachDeclarationVersion?: typeof COACH_DECLARATION_VERSION;
  guardianDeclarationVersion?: typeof GUARDIAN_DECLARATION_VERSION;
};

export function permissionFor(
  ageBand: AgeBand | undefined,
  decision: CoachPermission["decision"],
  accountId?: string,
  savedTrainingAllowed = ageBand === "adult",
): CoachPermission | null {
  if (ageBand !== "adult" && ageBand !== "13to17") return null;
  if (
    accountId !== undefined &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(accountId)
  )
    return null;
  return {
    version: 2,
    provider: "openai",
    policy: COACH_PERMISSION_POLICY,
    ageBand,
    decision,
    ...(accountId ? { accountId } : {}),
    savedTrainingAllowed: savedTrainingAllowed === true,
    ...(decision === "allowed"
      ? { coachDeclarationVersion: COACH_DECLARATION_VERSION }
      : {}),
    ...(ageBand === "13to17" && decision === "allowed"
      ? { guardianDeclarationVersion: GUARDIAN_DECLARATION_VERSION }
      : {}),
    declarant:
      decision === "declined"
        ? "none"
        : ageBand === "adult"
          ? "self"
          : "declared_parent_guardian",
  };
}
export function restoreCoachPermission(value: unknown): CoachPermission | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<Omit<CoachPermission, "version" | "policy">> & {
    version?: unknown;
    policy?: unknown;
  };
  const valid = permissionFor(
    row.ageBand,
    row.decision === "allowed" ? "allowed" : "declined",
    row.accountId,
    row.savedTrainingAllowed === undefined
      ? row.ageBand === "adult"
      : row.savedTrainingAllowed === true,
  );
  // Keep an earlier refusal; a basic-v1 Allow never grants expanded saved-data sharing.
  if (
    valid &&
    row.version === 1 &&
    row.provider === "openai" &&
    row.policy === "openai-coach-basic-2026-11-v1" &&
    row.decision === "declined" &&
    row.declarant === "none"
  )
    return valid;
  const restored =
    valid &&
    (row.ageBand !== "13to17" ||
      row.decision !== "allowed" ||
      row.guardianDeclarationVersion === GUARDIAN_DECLARATION_VERSION) &&
    (row.savedTrainingAllowed === undefined ||
      typeof row.savedTrainingAllowed === "boolean") &&
    row.version === 2 &&
    row.provider === "openai" &&
    row.policy === COACH_PERMISSION_POLICY &&
    (row.decision === "allowed" || row.decision === "declined") &&
    row.declarant === valid.declarant
      ? valid
      : null;
  if (restored && row.coachDeclarationVersion !== COACH_DECLARATION_VERSION)
    delete restored.coachDeclarationVersion;
  return restored;
}
export function permissionMatches(
  record: CoachPermission | null,
  ageBand: AgeBand | undefined,
  accountId?: string,
) {
  return Boolean(
    record &&
    record.version === 2 &&
    record.provider === "openai" &&
    record.policy === COACH_PERMISSION_POLICY &&
    record.ageBand === ageBand &&
    (accountId === undefined ||
      record.accountId === accountId ||
      (record.decision === "declined" && record.accountId === undefined)),
  );
}
export function adultCoachPermission(
  record: CoachPermission | null,
  ageBand: AgeBand | undefined,
  accountId?: string,
) {
  return (
    permissionMatches(record, ageBand, accountId) &&
    ageBand === "adult" &&
    record?.decision === "allowed" &&
    record.declarant === "self"
  );
}

export function cancelForPermissionChange(
  wasAllowed: boolean,
  allowed: boolean,
  changedRevision: boolean,
  action: "load" | "allowed" | "declined" | "clear",
  requestActive: boolean,
) {
  return (
    (wasAllowed && (!allowed || changedRevision)) ||
    (changedRevision && (action === "clear" || (!allowed && requestActive)))
  );
}

/** Consent writes serialize; withdrawal wins immediately and fences any older save. */
export function createCoachPermissionStore(storage: {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  remove(): Promise<void>;
}) {
  let snapshot = {
    record: null as CoachPermission | null,
    ready: false,
    error: false,
    revision: 0,
    action: "load" as "load" | "allowed" | "declined" | "clear",
  };
  let generation = 0;
  let revision = 0;
  let scoped = false;
  let savedAge: AgeBand | undefined;
  let loading: Promise<void> | null = null;
  let tail: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = (next: typeof snapshot) => {
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const queue = <T>(task: () => Promise<T>) => {
    const result = tail.then(task);
    tail = result.catch(() => {});
    return result;
  };
  async function load() {
    if (snapshot.ready) return;
    if (loading) return loading;
    const epoch = generation;
    loading = (async () => {
      try {
        const raw = await storage.read();
        const record = raw === null ? null : restoreCoachPermission(JSON.parse(raw));
        if (epoch === generation)
          publish({ ...snapshot, record, ready: true, error: false });
      } catch {
        if (epoch === generation)
          publish({ ...snapshot, record: null, ready: true, error: true });
      }
    })().finally(() => {
      if (epoch === generation) loading = null;
    });
    return loading;
  }
  const store = {
    load,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    allowed(age: AgeBand | undefined, accountId?: string) {
      return (
        snapshot.ready &&
        !snapshot.error &&
        adultCoachPermission(snapshot.record, age, accountId)
      );
    },
    async save(record: CoachPermission) {
      const clean = restoreCoachPermission(record);
      if (!clean) return false;
      const declining = clean.decision === "declined";
      const epoch = declining ? ++generation : generation;
      if (declining) {
        loading = null;
        publish({
          record: clean,
          ready: true,
          error: false,
          revision: ++revision,
          action: "declined",
        });
      }
      await load();
      return queue(async () => {
        if (epoch !== generation || snapshot.error) return false;
        try {
          await storage.write(JSON.stringify(clean));
          if (epoch !== generation) return false;
          publish({
            ...snapshot,
            record: clean,
            ready: true,
            error: false,
            revision: ++revision,
            action: clean.decision,
          });
          return true;
        } catch {
          if (epoch === generation) publish({ ...snapshot, record: null, error: true });
          return false;
        }
      });
    },
    clear() {
      const epoch = ++generation;
      loading = null;
      publish({
        record: null,
        ready: true,
        error: false,
        revision: ++revision,
        action: "clear",
      });
      return queue(async () => {
        try {
          await storage.remove();
          if (epoch === generation) publish({ ...snapshot, error: false });
          return epoch === generation;
        } catch {
          if (epoch === generation) publish({ ...snapshot, record: null, error: true });
          return false;
        }
      });
    },
    scopeAge(age: AgeBand | undefined, transition = false) {
      const changed = transition || (scoped && savedAge !== age);
      scoped = true;
      savedAge = age;
      if (changed && snapshot.record?.ageBand !== age) void store.clear();
      void load().then(() => {
        if (savedAge === age && snapshot.record && snapshot.record.ageBand !== age)
          void store.clear();
      });
    },
  };
  return store;
}
