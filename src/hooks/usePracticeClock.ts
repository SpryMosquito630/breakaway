import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { Active, pause, tickWithSignals } from "../domain/model";
import { practiceLifecycle } from "../domain/practiceClock";
import { useApp } from "../state/AppState";
import { useKeepTimerAwake } from "./useTimerFeedback";
import { usePracticeTimerFeedback } from "./usePracticeTimerFeedback";
export function usePracticeClock() {
  const { data, update, checkpointActive } = useApp();
  const [active, setActive] = useState(data.active);
  const ref = useRef(active);
  const checkpointAt = useRef(Date.now());
  const feedback = usePracticeTimerFeedback();
  useKeepTimerAwake(active?.running === true, "breakaway-practice");
  const commit = useCallback(
    (next: Active | null) => {
      feedback.sync(next);
      ref.current = next;
      setActive(next);
      checkpointAt.current = Date.now();
      update((st) => ({ ...st, active: next }));
    },
    [update, feedback],
  );
  const current = useCallback(() => {
    const a = ref.current;
    if (!a) return null;
    const result = tickWithSignals(a, Math.max(a.last, Date.now()));
    // A read/pause can reach a natural boundary before the next 200ms interval.
    // Only its end cue is current; missed countdown numerals never catch up.
    if (AppState.currentState === "active" && result.signals.includes("finish")) {
      feedback.play("finish", a, result.active);
      commit(result.active);
    }
    return result.active;
  }, [commit, feedback]);
  const pauseCurrent = useCallback(() => {
    const a = current();
    if (!a) return null;
    const stopped = pause(a, Math.max(a.last, Date.now()));
    commit(stopped);
    return stopped;
  }, [commit, current]);
  useEffect(() => {
    const incoming = data.active;
    const local = ref.current;
    if (incoming === local) return;
    if (
      incoming &&
      local &&
      incoming.id === local.id &&
      incoming.index === local.index &&
      incoming.ids[incoming.index] === local.ids[local.index] &&
      incoming.running &&
      local.running &&
      incoming.last < local.last
    )
      return;
    ref.current = incoming;
    feedback.sync(incoming);
    setActive(incoming);
  }, [data.active, feedback]);
  useEffect(() => {
    feedback.sync(ref.current);
  }, [feedback]);
  useEffect(() => {
    const id = setInterval(() => {
      const a = ref.current;
      if (!a?.running || AppState.currentState !== "active") return;
      const now = Math.max(a.last, Date.now());
      const result = tickWithSignals(a, now);
      for (const signal of result.signals) feedback.play(signal, a, result.active);
      ref.current = result.active;
      setActive((previous) =>
        !previous ||
        Math.ceil(previous.remaining) !== Math.ceil(result.active.remaining) ||
        previous.setClock?.index !== result.active.setClock?.index ||
        previous.setClock?.phase !== result.active.setClock?.phase ||
        previous.running !== result.active.running ||
        previous.warningSent !== result.active.warningSent ||
        previous.finishSent !== result.active.finishSent
          ? result.active
          : previous,
      );
      if (result.signals.length) {
        commit(result.active);
      } else if (now - checkpointAt.current >= 5000) {
        checkpointAt.current = now;
        checkpointActive(result.active);
      }
    }, 200);
    const sub = AppState.addEventListener("change", (status) => {
      const local = ref.current;
      if (!local?.running) return;
      // Reconcile before the next interval so a completed background block cannot replay a beep.
      const next = practiceLifecycle(local, status === "active");
      if (status === "active") feedback.sync(next);
      ref.current = next;
      setActive(next);
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [commit, checkpointActive, feedback, pauseCurrent]);
  return { active, current, commit, pauseCurrent };
}
