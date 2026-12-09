type StartTransition = (complete: () => void) => () => void;

// A native animation can finish after stop() or after a rapid reopen. Only the
// latest completed close is allowed to unmount a disclosure's children.
export function createDisclosureTransition() {
  let revision = 0;
  let stop: (() => void) | undefined;

  const cancel = () => {
    revision += 1;
    const previous = stop;
    stop = undefined;
    previous?.();
  };

  return {
    cancel,
    update(open: boolean, start: StartTransition, onClosed: () => void) {
      cancel();
      const current = revision;
      let completed = false;
      const cancelAnimation = start(() => {
        if (revision !== current || completed) return;
        completed = true;
        stop = undefined;
        if (!open) onClosed();
      });
      if (revision === current && !completed) stop = cancelAnimation;
    },
  };
}
