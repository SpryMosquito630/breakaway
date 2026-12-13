import {
  currentDrillResult,
  creditedDrillCount,
  creditedDrillResults,
  normalizeHistoryCredit,
  trainingResultStatus,
  tick,
  type AppData,
  type History,
} from "./model";
import { localDateKey } from "./planning";
import { programProgress } from "./trainingProgram";

export type TrainingChecklistRow = {
  id: string;
  index: number;
  status: "done" | "skipped" | "next" | "upcoming";
  seconds: number;
};
export type TrainingChecklist = {
  rows: TrainingChecklistRow[];
  completed: number;
  total: number;
  /** Only a live or fresh session is actionable; an ended history is evidence. */
  nextIndex?: number;
  history?: History;
};

/** Same-day program evidence takes priority over unrelated optional practice.
 * The run ID stays stable when completion advances its curriculum week. */
export function latestTrainingHistory(
  data: AppData,
  now = new Date(),
): History | undefined {
  const today = localDateKey(now);
  const inProgram = (item: History) =>
    !!data.trainingProgram &&
    item.program?.id === data.trainingProgram.id &&
    item.program.startedAt === data.trainingProgram.startedAt;
  return data.history.reduce<History | undefined>((latest, item) => {
    const date = new Date(item.date);
    if (
      !Number.isFinite(date.getTime()) ||
      date > now ||
      localDateKey(date) !== today ||
      !item.drills?.length
    )
      return latest;
    if (latest && inProgram(latest) !== inProgram(item))
      return inProgram(item) ? item : latest;
    return !latest || date.getTime() >= Date.parse(latest.date) ? item : latest;
  }, undefined);
}

/** Read saved session evidence without changing a plan or starting a session. */
export function trainingChecklist(
  data: AppData,
  ids: string[],
  now = new Date(),
): TrainingChecklist {
  if (data.active) {
    const active = tick(data.active, now.getTime());
    const rows: TrainingChecklistRow[] = active.ids.map((id, index) => ({
      id,
      index,
      status:
        index === active.index
          ? active.phase === "timer" && currentDrillResult(active)?.status === "done"
            ? "done"
            : "next"
          : "upcoming",
      seconds:
        index === active.index
          ? Math.max(0, active.blockElapsed ?? active.duration - active.remaining)
          : 0,
    }));
    // Replacements can leave extra recorded attempts. Walk backward so each
    // advanced slot receives its latest matching result, never another ID's.
    const results = active.results ?? [];
    const credited = creditedDrillResults(results, active.elapsed);
    let cursor = results.length - 1;
    for (let index = Math.min(active.index, rows.length) - 1; index >= 0; index--) {
      const slotResults = results.filter((result) => result.slot === index);
      if (slotResults.length) {
        const trained = [...slotResults]
          .reverse()
          .find((result) => credited.some((entry) => entry.result === result));
        const result = trained ?? slotResults.at(-1)!;
        rows[index] = {
          id: result.id,
          index,
          status: trained ? "done" : "skipped",
          seconds: result.seconds,
        };
        continue;
      }
      for (let resultIndex = cursor; resultIndex >= 0; resultIndex--) {
        const result = results[resultIndex];
        if (result.id !== rows[index].id) continue;
        rows[index] = {
          ...rows[index],
          status: trainingResultStatus(result),
          seconds: result.seconds,
        };
        cursor = resultIndex - 1;
        break;
      }
    }
    return {
      rows,
      completed: rows.filter((row) => row.status === "done").length,
      total: rows.length,
      ...(active.index >= 0 && active.index < rows.length
        ? { nextIndex: active.index }
        : {}),
    };
  }

  const saved = latestTrainingHistory(data, now);
  const history = saved && normalizeHistoryCredit(saved);
  const rows: TrainingChecklistRow[] = history
    ? history.drills!.map((result, index) => ({
        ...result,
        status: trainingResultStatus(result),
        index,
      }))
    : ids.map((id, index) => ({
        id,
        index,
        status: index === 0 ? "next" : "upcoming",
        seconds: 0,
      }));
  return {
    rows,
    completed: history
      ? creditedDrillCount(history.drills ?? [], history.total, history.seconds)
      : 0,
    total: history?.total ?? rows.length,
    ...(history ? { history: saved } : ids.length ? { nextIndex: 0 } : {}),
  };
}

export type ProgramLesson = {
  /** Authored stage, zero-based. */
  week: number;
  /** Lesson position across the whole program, zero-based. */
  index: number;
  status: "done" | "current" | "upcoming";
};

/** Two distinct qualifying practice days in each of four authored stages. */
export function programLessonProgress(data: AppData, now = new Date()): ProgramLesson[] {
  const progress = programProgress(data, now);
  const actionable =
    !!data.trainingProgram &&
    !data.trainingProgram.paused &&
    !data.planCustomized &&
    !!progress &&
    !progress.complete;
  return Array.from({ length: 8 }, (_, index) => {
    const week = Math.floor(index / 2);
    const earned = Math.min(2, progress?.counts[week] ?? 0);
    const slot = index % 2;
    return {
      week,
      index,
      status:
        slot < earned
          ? "done"
          : actionable && week === progress.week && slot === earned
            ? "current"
            : "upcoming",
    };
  });
}
