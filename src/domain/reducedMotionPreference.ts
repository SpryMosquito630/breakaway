type MotionPreferenceSource = {
  isReduceMotionEnabled: () => Promise<boolean>;
  addEventListener: (
    event: "reduceMotionChanged",
    listener: (enabled: boolean) => void,
  ) => { remove: () => void };
};

/** A system event owns the preference once it supersedes the initial query. */
export function observeReducedMotionPreference(
  source: MotionPreferenceSource,
  onChange: (enabled: boolean) => void,
) {
  let current = true;
  let changed = false;
  const subscription = source.addEventListener("reduceMotionChanged", (enabled) => {
    if (!current) return;
    changed = true;
    onChange(enabled);
  });
  try {
    void source
      .isReduceMotionEnabled()
      .then((enabled) => {
        if (current && !changed) onChange(enabled);
      })
      .catch(() => {});
  } catch {
    // Keep the conservative default if the platform cannot read this preference.
  }
  return () => {
    current = false;
    subscription.remove();
  };
}
