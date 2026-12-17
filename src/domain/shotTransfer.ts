/** A one-use approval for one selected clip and request; never persisted or inherited. */
export function createShotTransferGate<T>() {
  let pending: { value: T } | null = null;
  let disposed = false;
  return {
    activate() {
      disposed = false;
    },
    request(value: T) {
      if (!disposed) pending = { value };
    },
    hasPending() {
      return pending !== null;
    },
    cancel() {
      pending = null;
    },
    dispose() {
      disposed = true;
      pending = null;
    },
    async approve(transfer: (value: T) => Promise<void>, expected?: T): Promise<boolean> {
      const request = pending;
      // An old disclosure's callback cannot approve a newly offered provider/player.
      if (disposed || !request || (expected !== undefined && request.value !== expected))
        return false;
      pending = null;
      // Consume before awaiting: repeated taps cannot dispatch another upload.
      await transfer(request.value);
      return true;
    },
  };
}
