import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import type { Active } from "../domain/model";
import { finalPracticeBlockEnded } from "../domain/practiceCompletion";

/** Focus/foreground may defer the handoff, but never repeat an accepted completion. */
export function useFinalPracticeCompletion(options: {
  active: Active | null;
  focused: boolean;
  blocked: boolean;
  current: () => Active | null;
  finish: (active: Active) => boolean;
}) {
  const latest = useRef(options);
  latest.current = options;
  const completed = useRef<string | null>(null);
  const complete = () => {
    const current = latest.current;
    if (!current.focused || current.blocked || AppState.currentState !== "active") return;
    const active = current.current();
    if (!active || !finalPracticeBlockEnded(active) || completed.current === active.id)
      return;
    completed.current = active.id;
    if (!current.finish(active)) completed.current = null;
  };
  useEffect(() => {
    complete();
  }, [options.active, options.focused, options.blocked]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") complete();
    });
    return () => subscription.remove();
  }, []);
}
