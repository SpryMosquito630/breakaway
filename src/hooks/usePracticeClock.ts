import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { Active, pause, tick, tickWithSignals } from "../domain/model";
import { samePracticeBlock } from "../domain/practiceActions";
import { practiceLifecycle } from "../domain/practiceClock";
import { useApp } from "../state/AppState";
import { useKeepTimerAwake } from "./useTimerFeedback";
import { usePracticeTimerFeedback } from "./usePracticeTimerFeedback";
export function usePracticeClock() {
  const { data, update, checkpointActive } = useApp();
  const [active, setActive] = useState(data.active);
  const ref = useRef(active);
  const checkpointAt = useRef(Date.now());
  const pendingBeep = useRef<Active | null>(null);
  const feedback = usePracticeTimerFeedback();
  useKeepTimerAwake(active?.running === true, "breakaway-practice");
  const commit = useCallback(
    (next: Active | null) => {
      const pending = pendingBeep.current;
      if (
        !next?.running ||
        (pending &&
          (!samePracticeBlock(next, pending) ||
            Math.ceil(next.setClock?.remaining ?? next.remaining) !==
              Math.ceil(pending.setClock?.remaining ?? pending.remaining)))
      )
        pendingBeep.current = null;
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
  const presented = useCallback(
    (expected: Active) => {
      const pending = pendingBeep.current,
        active = ref.current;
      if (
        !pending ||
        !active?.running ||
        AppState.currentState !== "active" ||
        !samePracticeBlock(active, expected) ||
        !samePracticeBlock(pending, expected)
      )
        return;
      const digit = Math.ceil(expected.setClock?.remaining ?? expected.remaining);
      const live = tick(active, Math.max(active.last, Date.now()));
      if (
        digit !== Math.ceil(pending.setClock?.remaining ?? pending.remaining) ||
        digit !== Math.ceil(live.setClock?.remaining ?? live.remaining) ||
        live.setClock?.phase === "rest"
      )
        return;
      pendingBeep.current = null;
      feedback.play("countdown", pending, live);
    },
    [feedback],
  );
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
    pendingBeep.current = null;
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
      if (result.signals.includes("countdown")) pendingBeep.current = result.active;
      for (const signal of result.signals)
        if (signal === "finish") feedback.play(signal, a, result.active);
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
      if (result.signals.includes("finish")) {
        commit(result.active);
      } else if (now - checkpointAt.current >= 5000) {
        checkpointAt.current = now;
        checkpointActive(result.active);
      }
    }, 200);
    const sub = AppState.addEventListener("change", (status) => {
      const local = ref.current;
      pendingBeep.current = null;
      if (!local?.running) return;
      // Reconcile before the next interval so a completed background block cannot replay a beep.
      const next = practiceLifecycle(local, status === "active");
      if (status === "active") feedback.sync(next);
      ref.current = next;
      setActive(next);
    });
    return () => {
      clearInterval(id);
      pendingBeep.current = null;
      sub.remove();
    };
  }, [commit, checkpointActive, feedback, pauseCurrent]);
  return { active, current, commit, pauseCurrent, presented };
}
