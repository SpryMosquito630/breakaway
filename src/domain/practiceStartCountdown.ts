import type { Active } from "./model";

export type PracticeStartDigit = 3 | 2 | 1;
export type PracticeStartCountdownState = { digit: PracticeStartDigit; token: number };

/** A fresh preparation must remain the same immutable object until explicit start. */
export function samePreparedPractice(
  live: Active | null,
  expected: Active,
): live is Active {
  return (
    live === expected && live.phase === "setup" && !live.running && live.remaining > 0
  );
}

/** Only the explicit Start action for a brand-new session can cross preparation. */
export function canAutoStartPractice(
  active: Active | null,
  requestedSessionId: unknown,
): active is Active {
  return (
    typeof requestedSessionId === "string" &&
    active !== null &&
    active.id === requestedSessionId &&
    samePreparedPractice(active, active) &&
    active.index === 0 &&
    !active.warmed &&
    active.elapsed === 0 &&
    (active.blockElapsed ?? 0) === 0 &&
    active.remaining === active.duration &&
    active.done === 0 &&
    active.skipped === 0 &&
    !active.results?.length &&
    !active.setClock &&
    !active.skippedWork
  );
}

export function createPracticeStartCountdown(options: {
  canContinue: (expected: Active) => boolean;
  show: (state: PracticeStartCountdownState | null) => void;
  prepare?: (token: number, expected: Active) => boolean | Promise<boolean>;
  activity?: (busy: boolean) => void;
  pulse: (state: PracticeStartCountdownState, expected: Active) => void;
  stop?: () => void;
  complete: (expected: Active) => void;
  schedule?: (callback: () => void, milliseconds: number) => unknown;
  clear?: (handle: unknown) => void;
}) {
  const schedule =
    options.schedule ?? ((callback, milliseconds) => setTimeout(callback, milliseconds));
  const clear =
    options.clear ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let revision = 0,
    disposed = false;
  let pending: {
    expected: Active;
    token: number;
    digit: PracticeStartDigit | null;
    presented: boolean;
  } | null = null;
  let timer: unknown;
  function cancel(token?: number, notify = true) {
    if (token !== undefined && token !== pending?.token) return;
    if (timer !== undefined) clear(timer);
    timer = undefined;
    const existed = pending !== null;
    pending = null;
    revision++;
    if (existed) options.stop?.();
    if (notify && !disposed) {
      if (existed) options.show(null);
      options.activity?.(false);
    }
  }
  function valid(attempt: NonNullable<typeof pending>) {
    return (
      !disposed &&
      pending === attempt &&
      attempt.token === revision &&
      options.canContinue(attempt.expected)
    );
  }
  function show(attempt: NonNullable<typeof pending>, digit: PracticeStartDigit) {
    if (!valid(attempt)) {
      cancel(attempt.token);
      return;
    }
    attempt.digit = digit;
    attempt.presented = false;
    options.show({ digit, token: attempt.token });
  }
  return {
    begin(expected: Active) {
      if (disposed || pending || !options.canContinue(expected)) return false;
      const attempt = { expected, token: ++revision, digit: null, presented: false };
      pending = attempt;
      options.activity?.(true);
      if (options.prepare) {
        const prepared = (ready: boolean) => {
          if (!valid(attempt)) return;
          if (ready) show(attempt, 3);
          else cancel(attempt.token);
        };
        try {
          const result = options.prepare(attempt.token, expected);
          if (typeof result === "boolean") prepared(result);
          else void result.then(prepared).catch(() => cancel(attempt.token));
        } catch {
          cancel(attempt.token);
        }
      } else show(attempt, 3);
      return true;
    },
    /** Native presentation, rather than a React state request, starts each interval. */
    presented(state: PracticeStartCountdownState) {
      const attempt = pending;
      if (
        !attempt ||
        !valid(attempt) ||
        state.token !== attempt.token ||
        state.digit !== attempt.digit ||
        attempt.presented
      )
        return false;
      attempt.presented = true;
      options.pulse(state, attempt.expected);
      const digit = state.digit;
      timer = schedule(() => {
        if (pending !== attempt || attempt.digit !== digit || !attempt.presented) return;
        if (!valid(attempt)) {
          cancel(attempt.token);
          return;
        }
        timer = undefined;
        if (digit > 1) show(attempt, (digit - 1) as PracticeStartDigit);
        else {
          pending = null;
          revision++;
          options.stop?.();
          options.show(null);
          options.activity?.(false);
          options.complete(attempt.expected);
        }
      }, 1000);
      return true;
    },
    cancel,
    reconcile() {
      if (pending && !options.canContinue(pending.expected)) cancel(pending.token);
    },
    activate() {
      disposed = false;
    },
    dispose() {
      cancel(undefined, false);
      disposed = true;
    },
  };
}
