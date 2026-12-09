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
    cancel() {
      pending = null;
    },
    dispose() {
      disposed = true;
      pending = null;
    },
    async approve(transfer: (value: T) => Promise<void>): Promise<boolean> {
      const request = pending;
      pending = null;
      // Consume before awaiting: repeated taps cannot dispatch another upload.
      if (disposed || !request) return false;
      await transfer(request.value);
      return true;
    },
  };
}
