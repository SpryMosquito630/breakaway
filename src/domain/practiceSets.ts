import type { Active } from "./model";

export const SET_REST_SECONDS = 10;

/** Authored work rounds share the frozen wall-time budget, with no terminal rest.
 * A short final remainder is shared with the preceding set; no work set exceeds
 * the authored interval and no duration is extended. */
export function practiceSetWork(duration: number, target?: string): number[] {
  const match = target?.match(
    /per (\d+)-second work round\.|Work for up to (\d+) seconds, then rest/,
  );
  const work = match ? Number(match[1] ?? match[2]) : duration;
  if (!Number.isFinite(work) || work < 1 || !Number.isFinite(duration) || duration < 1)
    return [duration];
  const count = Math.max(
    1,
    Math.ceil((duration + SET_REST_SECONDS) / (work + SET_REST_SECONDS)),
  );
  const sets: number[] = [];
  let left = duration - SET_REST_SECONDS * (count - 1);
  for (let index = 0; index < count; index++) {
    const seconds = Math.min(work, left - (count - index - 1));
    sets.push(seconds);
    left -= seconds;
  }
  // Avoid an incidental one-second final set at an interval boundary.
  if (sets.length > 1 && sets.at(-1)! <= SET_REST_SECONDS) {
    const pair = sets.at(-1)! + sets.at(-2)!;
    sets[sets.length - 2] = Math.ceil(pair / 2);
    sets[sets.length - 1] = Math.floor(pair / 2);
  }
  return sets;
}

export function startPracticeSets(active: Active, target?: string): Active {
  // Never infer or rewrite a previously started frozen block.
  if (active.phase === "timer") return active;
  const work = practiceSetWork(active.duration, target);
  return { ...active, setClock: { work, index: 0, phase: "work", remaining: work[0] } };
}

/** Reject malformed new timing rather than silently converting it into a legacy completion. */
export function validPracticeSetClock(active: Active): boolean {
  const set = active.setClock;
  const omitted = active.skippedWork;
  if (
    omitted !== undefined &&
    (!Array.isArray(omitted) ||
      !omitted.length ||
      !omitted.every((n) => Number.isFinite(n) && n >= 0) ||
      !omitted.some((n) => n > 0) ||
      !Number.isFinite(active.blockElapsed) ||
      (active.blockElapsed ?? 0) < 0 ||
      (active.blockElapsed ?? 0) > active.elapsed ||
      active.phase !== "timer")
  )
    return false;
  if (set === undefined)
    return (
      omitted === undefined ||
      (omitted.length === 1 &&
        omitted[0] <= active.duration &&
        active.remaining === 0 &&
        active.running === false &&
        Number.isFinite(active.blockElapsed) &&
        Math.abs((active.blockElapsed ?? 0) + omitted[0] - active.duration) < 0.001)
    );
  if (
    !set ||
    !Array.isArray(set.work) ||
    !set.work.length ||
    set.work.length > 3600 ||
    !set.work.every((n) => Number.isFinite(n) && n > 0) ||
    !Number.isInteger(set.index) ||
    set.index < 0 ||
    set.index >= set.work.length ||
    !["work", "rest"].includes(set.phase) ||
    !Number.isFinite(set.remaining) ||
    set.remaining < 0 ||
    (set.remaining === 0 &&
      !(
        active.remaining === 0 &&
        set.index === set.work.length - 1 &&
        set.phase === "work"
      )) ||
    set.remaining > (set.phase === "rest" ? 10 : set.work[set.index]) ||
    (set.phase === "rest" && set.index === set.work.length - 1)
  )
    return false;
  if (
    omitted &&
    (omitted.length !== set.work.length ||
      omitted.some(
        (n, index) =>
          n > set.work[index] ||
          (index > set.index && n !== 0) ||
          (index === set.index &&
            n > 0 &&
            !(set.phase === "rest" || (set.remaining === 0 && active.remaining === 0))),
      ))
  )
    return false;
  const total = set.work.reduce((sum, n) => sum + n, 0) + 10 * (set.work.length - 1);
  const future =
    set.work.slice(set.index + 1).reduce((sum, n) => sum + n, 0) +
    10 * (set.work.length - set.index - 1 - (set.phase === "rest" ? 1 : 0));
  return (
    Math.abs(total - active.duration) < 0.001 &&
    active.phase === "timer" &&
    Number.isFinite(active.blockElapsed) &&
    Math.abs(
      (active.blockElapsed ?? 0) -
        (set.work.slice(0, set.index).reduce((sum, n) => sum + n, 0) +
          (set.phase === "rest"
            ? set.work[set.index]
            : set.work[set.index] - set.remaining) -
          (omitted?.reduce((sum, n) => sum + n, 0) ?? 0)),
    ) < 0.001 &&
    Math.abs(set.remaining + future - active.remaining) < 0.001 &&
    (active.remaining > 0 || (set.index === set.work.length - 1 && set.phase === "work"))
  );
}
