import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import type { Active } from "../domain/model";
import { samePracticeBlock } from "../domain/practiceActions";
import { practiceBlockEnded } from "../domain/practiceCompletion";

/** Ended nonfinal drills open setup once; the player starts the next timer. */
export function useNextPracticeDrill(options: {
  active: Active | null;
  focused: boolean;
  blocked: boolean;
  current: () => Active | null;
  advance: (active: Active) => boolean;
}) {
  const latest = useRef(options);
  latest.current = options;
  const completed = useRef<Active | null>(null);
  const advance = () => {
    const current = latest.current;
    if (!current.focused || current.blocked || AppState.currentState !== "active") return;
    const active = current.current();
    if (
      !active ||
      !practiceBlockEnded(active) ||
      active.index >= active.ids.length - 1 ||
      !current.active ||
      !samePracticeBlock(active, current.active) ||
      (completed.current && samePracticeBlock(active, completed.current))
    )
      return;
    completed.current = active;
    if (!current.advance(active)) completed.current = null;
  };
  useEffect(() => {
    advance();
  }, [options.active, options.focused, options.blocked]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") advance();
    });
    return () => subscription.remove();
  }, []);
}
