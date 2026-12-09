/** Invoke in an effect. Register ownership before configuration, which may also fail. */
export function createOwnedPlayerPair<T>(
  sources: [string, string],
  create: (uri: string) => T,
  configure: (player: T) => void,
  release: (player: T) => void,
) {
  const players: T[] = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const player of players) {
      try {
        release(player);
      } catch {
        /* Still release the other owned player. */
      }
    }
  };
  try {
    for (const source of sources) {
      const player = create(source);
      players.push(player);
      configure(player);
    }
  } catch (error) {
    dispose();
    throw error;
  }
  return { players: players as [T, T], dispose };
}
