/** Only the latest, uninterrupted exit may release a modal's retained content. */
export function createSheetPresence() {
  let revision = 0;
  return {
    begin(open: boolean) {
      const current = ++revision;
      return (finished: boolean) => finished && !open && current === revision;
    },
    cancel() {
      revision += 1;
    },
  };
}
