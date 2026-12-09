/** Drain edits made while a save is in flight before leaving the review. */
export async function saveLatest<T>(
  read: () => T,
  save: () => Promise<boolean>,
  canceled: () => boolean,
): Promise<boolean> {
  while (!canceled()) {
    const snapshot = read();
    if (!(await save()) || canceled()) return false;
    if (read() === snapshot) return true;
  }
  return false;
}
