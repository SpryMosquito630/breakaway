import test from "node:test";
import assert from "node:assert/strict";
import { createDisclosureTransition } from "../src/components/disclosureTransition";

test("reopening invalidates an exiting animation before stopping it", () => {
  const transition = createDisclosureTransition();
  let unmounts = 0;
  let closeFinished = () => {};
  let stops = 0;
  transition.update(
    false,
    (complete) => {
      closeFinished = complete;
      return () => {
        stops += 1;
        complete(); // Native completion can race with stop().
      };
    },
    () => unmounts++,
  );
  transition.update(
    true,
    () => () => {},
    () => unmounts++,
  );
  closeFinished();
  assert.equal(stops, 1);
  assert.equal(unmounts, 0, "A rapid reopen keeps the existing child instance");
});

test("only the latest successful close unmounts children, exactly once", () => {
  const transition = createDisclosureTransition();
  const completions: (() => void)[] = [];
  let unmounts = 0;
  const start = (complete: () => void) => {
    completions.push(complete);
    return () => {};
  };
  transition.update(false, start, () => unmounts++);
  transition.update(true, start, () => unmounts++);
  transition.update(false, start, () => unmounts++);
  completions[0]();
  completions[1]();
  assert.equal(unmounts, 0);
  completions[2]();
  completions[2]();
  assert.equal(unmounts, 1);
});

test("reduced motion closes synchronously and later cleanup is safe", () => {
  const transition = createDisclosureTransition();
  let unmounts = 0;
  let stops = 0;
  const instant = (complete: () => void) => {
    complete();
    return () => stops++;
  };
  transition.update(true, instant, () => unmounts++);
  transition.update(false, instant, () => unmounts++);
  assert.equal(unmounts, 1);
  transition.cancel();
  assert.equal(stops, 0, "Completed transitions need no cancellation");
});

test("unmount cleanup blocks queued animation completion", () => {
  const transition = createDisclosureTransition();
  let complete = () => {};
  let unmounts = 0;
  transition.update(
    false,
    (callback) => {
      complete = callback;
      return () => {};
    },
    () => unmounts++,
  );
  transition.cancel();
  complete();
  assert.equal(unmounts, 0);
});
