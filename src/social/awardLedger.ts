import type { Achievement } from "./achievements";
export type AwardLedger = { version: 1; earned: Record<string, string> };
export const awardLedgerKey = "breakaway-achievements-v1";
export const initialAwardLedger = (): AwardLedger => ({ version: 1, earned: {} });
export function restoreAwardLedger(value: unknown): AwardLedger {
  const result = initialAwardLedger();
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("earned" in value) ||
    !value.earned ||
    typeof value.earned !== "object"
  )
    return result;
  for (const [id, date] of Object.entries(value.earned))
    if (
      /^(drills|days|minutes|variety):[1-9]\d{0,3}$/.test(id) &&
      typeof date === "string" &&
      Number.isFinite(Date.parse(date)) &&
      Date.parse(date) <= Date.now()
    )
      result.earned[id] = new Date(date).toISOString();
  return result;
}
export function recordAwards(
  ledger: AwardLedger,
  items: readonly Achievement[],
): AwardLedger {
  const earned = { ...ledger.earned };
  for (const item of items)
    if (item.earnedAt && !earned[item.id]) earned[item.id] = item.earnedAt;
  return { version: 1, earned };
}
export function withAwardLedger(
  items: readonly Achievement[],
  ledger: AwardLedger,
): Achievement[] {
  return items
    .map((item) => ({ ...item, earnedAt: ledger.earned[item.id] ?? item.earnedAt }))
    .sort((a, b) => {
      if (a.earnedAt && b.earnedAt)
        return (
          Date.parse(b.earnedAt) - Date.parse(a.earnedAt) || a.id.localeCompare(b.id)
        );
      return Number(!!b.earnedAt) - Number(!!a.earnedAt);
    });
}

/** Private cloud progress is projected for the current signed-in owner, never copied into another device/account ledger. */
export function mergeSharedAchievements(
  items: readonly Achievement[],
  shared: readonly {
    id: string;
    kind: string;
    target: number;
    value: number;
    earnedAt: string | null;
  }[],
  now = new Date(),
): Achievement[] {
  return items
    .map((item) => {
      const remote = shared.find(
        (row) =>
          row.id === item.id && row.kind === item.kind && row.target === item.target,
      );
      if (!remote || !Number.isFinite(remote.value) || remote.value < 0) return item;
      const date =
        remote.earnedAt &&
        Number.isFinite(Date.parse(remote.earnedAt)) &&
        Date.parse(remote.earnedAt) <= now.getTime() &&
        remote.value >= item.target
          ? new Date(remote.earnedAt).toISOString()
          : null;
      const earnedAt =
        item.earnedAt && date
          ? new Date(Math.min(Date.parse(item.earnedAt), Date.parse(date))).toISOString()
          : (item.earnedAt ?? date);
      return {
        ...item,
        value: Math.max(item.value, Math.min(item.target, Math.floor(remote.value))),
        earnedAt,
      };
    })
    .sort((a, b) =>
      a.earnedAt && b.earnedAt
        ? Date.parse(b.earnedAt) - Date.parse(a.earnedAt) || a.id.localeCompare(b.id)
        : Number(!!b.earnedAt) - Number(!!a.earnedAt),
    );
}
