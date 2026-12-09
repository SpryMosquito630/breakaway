import type { SavedReplay } from "./repository";
export type ReplayFilter = "all" | "reviewed" | "unreviewed";
export function filterReplays(
  records: SavedReplay[],
  query: string,
  filter: ReplayFilter,
) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return records.filter((record) => {
    const reviewed = Boolean(record.report?.technique);
    if (filter === "reviewed" && !reviewed) return false;
    if (filter === "unreviewed" && reviewed) return false;
    const text = [record.title, ...(record.tags ?? [])].join(" ").toLocaleLowerCase();
    return terms.every((term) => text.includes(term));
  });
}
