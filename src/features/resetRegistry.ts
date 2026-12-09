const resets = new Map<string, () => Promise<void>>();

export function registerFeatureReset(key: string, reset: () => Promise<void>) {
  resets.set(key, reset);
  return () => {
    if (resets.get(key) === reset) resets.delete(key);
  };
}

export async function resetFeatureStores(
  fallbacks: ReadonlyMap<string, () => Promise<void>> = new Map(),
) {
  // A lazy screen may never have registered its store during this app session.
  // Loaded stores take precedence so their queues and in-memory state are fenced.
  const actions = new Map([...fallbacks, ...resets]);
  const results = await Promise.allSettled([...actions.values()].map((reset) => reset()));
  if (results.some((result) => result.status === "rejected"))
    throw new Error(
      "Some local data could not be cleared. Keep the app open and try again.",
    );
}
