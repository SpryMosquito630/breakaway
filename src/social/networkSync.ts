import type { PracticeEvent } from "../progression/engine";
export type SyncConnection = {
  getRevision(): number;
  assertAccess(scope: number): void;
  call<T>(action: string, body: unknown, scope: number): Promise<T>;
};
/** The training history already supplies validated events. A separate lifetime
 * ledger preserves first-seen local days when available, but cannot block uploads. */
export function practiceEventsToSync(
  events: readonly PracticeEvent[],
  synced: ReadonlySet<string>,
  savedDays: Readonly<Record<string, string>> = {},
) {
  return events
    .filter((event) => !synced.has(event.id))
    .map((event) => ({
      ...event,
      day: savedDays[event.id] ?? event.day,
    }));
}

/** One immutable account/session scope covers every batch, including after async retries. */
export async function syncSharedPractice(
  active: SyncConnection,
  events: readonly PracticeEvent[],
) {
  const scope = active.getRevision();
  let accepted = 0,
    weeklyXp = 0;
  for (let index = 0; index < events.length; index += 200) {
    active.assertAccess(scope);
    const result = await active.call<{ accepted: number; weeklyXp: number }>(
      "syncPractice",
      {
        events: events.slice(index, index + 200).map((e) => ({
          id: e.id,
          date: e.date.toISOString(),
          day: e.day,
          drill: e.drill,
          seconds: e.seconds,
        })),
      },
      scope,
    );
    active.assertAccess(scope);
    accepted += result.accepted;
    weeklyXp = result.weeklyXp;
  }
  return { accepted, weeklyXp };
}
