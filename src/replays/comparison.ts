import type { ReplayDriver } from "./repository";
export type ComparisonAlignment = { left: number; right: number; duration: number };
/** Alignment is explicit user input; offsets are never inferred from a shot score. */
export function comparisonAlignment(
  leftDuration: number,
  rightDuration: number,
  left = 0,
  right = 0,
): ComparisonAlignment | null {
  if (
    ![leftDuration, rightDuration, left, right].every(Number.isFinite) ||
    leftDuration <= 0 ||
    rightDuration <= 0 ||
    left < 0 ||
    right < 0 ||
    left >= leftDuration ||
    right >= rightDuration
  )
    return null;
  return { left, right, duration: Math.min(leftDuration - left, rightDuration - right) };
}
export function comparisonTimes(alignment: ComparisonAlignment, elapsed: number) {
  const time = Math.max(
    0,
    Math.min(alignment.duration, Number.isFinite(elapsed) ? elapsed : 0),
  );
  return { elapsed: time, left: alignment.left + time, right: alignment.right + time };
}
type PairRepository = Pick<ReplayDriver, "open" | "release"> & {
  retain: (id: string) => () => void;
};
/** Lease before opening; cancellation/failure releases every successful URI exactly once. */
export function openComparison(repository: PairRepository, left: string, right: string) {
  if (left === right) throw new Error("Choose two different saved replays.");
  let closed = false;
  const releases = [repository.retain(left), repository.retain(right)];
  const uris = new Set<string>();
  const close = () => {
    if (closed) return;
    closed = true;
    for (const uri of uris) repository.release(uri);
    uris.clear();
    releases.forEach((release) => release());
  };
  const open = async (id: string) => {
    const uri = await repository.open(id);
    if (closed) {
      repository.release(uri);
      throw new Error("Comparison closed.");
    }
    uris.add(uri);
    return uri;
  };
  const ready = Promise.all([open(left), open(right)])
    .then(([leftUri, rightUri]) => ({ leftUri, rightUri }))
    .catch((error) => {
      close();
      throw error;
    });
  return { ready, close };
}
