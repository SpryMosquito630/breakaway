export type PendingDeletion = {
  userId: string;
  token: string;
  operation: string;
  remoteDeleted: boolean;
};
export type DeletionConnection = {
  getAiCredential(): Promise<{ userId: string; accessToken: string; revision: number }>;
  getRevision(): number;
  getSnapshot(): { user: { id: string } | null };
};
export function deletionIssue(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}
/** An exact stored bearer+operation receipt can acknowledge a lost success reply.
 * A generic 401 never means deletion succeeded. Never accepts a target UID. */
export function createAccountDeletion(options: {
  base: string;
  connection: DeletionConnection;
  read(): Promise<PendingDeletion | null>;
  write(value: PendingDeletion): Promise<void>;
  remove(): Promise<void>;
  randomId(): string;
  send: typeof fetch;
  requestTimeoutMs?: number;
  appleProof(): Promise<{ code: string; nonce: string }>;
}) {
  let busy = false;
  return async function deleteAccount(clearLocal: () => Promise<void>) {
    if (busy) throw deletionIssue("request_in_progress", "Deletion is already running.");
    busy = true;
    const revision = options.connection.getRevision();
    const currentId = options.connection.getSnapshot().user?.id;
    const assertCurrent = () => {
      const id = options.connection.getSnapshot().user?.id;
      if (options.connection.getRevision() !== revision || id !== currentId)
        throw deletionIssue(
          "account_changed",
          "Your account changed. Return to Delete account before retrying.",
        );
    };
    try {
      let pending = await options.read();
      assertCurrent();
      if (pending && currentId && pending.userId !== currentId)
        throw deletionIssue(
          "account_changed",
          "A different account has an unfinished deletion. Sign out before finishing it.",
        );
      if (!pending) {
        const credential = await options.connection.getAiCredential();
        assertCurrent();
        if (credential.userId !== currentId || credential.revision !== revision)
          throw deletionIssue(
            "account_changed",
            "Your account changed. Retry from its account page.",
          );
        pending = {
          userId: credential.userId,
          token: credential.accessToken,
          operation: options.randomId(),
          remoteDeleted: false,
        };
        await options.write(pending);
        assertCurrent();
      }
      if (!pending.remoteDeleted) {
        let apple: { code: string; nonce: string } | undefined;
        for (let attempt = 0; attempt < 2; attempt++) {
          assertCurrent();
          const controller = new AbortController();
          const deadline = setTimeout(
            () => controller.abort(),
            options.requestTimeoutMs ?? 90_000,
          );
          let response: Response;
          let value: any;
          try {
            response = await options.send(options.base + "/delete", {
              signal: controller.signal,
              method: "POST",
              redirect: "error",
              cache: "no-store",
              headers: {
                Authorization: "Bearer " + pending.token,
                "X-Request-ID": pending.operation,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                confirmation: "DELETE",
                ...(apple ? { apple } : {}),
              }),
            });
            assertCurrent();
            value = await response.json();
          } finally {
            clearTimeout(deadline);
          }
          assertCurrent();
          if (response.ok && value?.deleted === true) {
            pending = { ...pending, remoteDeleted: true };
            await options.write(pending);
            assertCurrent();
            break;
          }
          const code = value?.error?.code;
          if (code === "apple_reauthentication_required" && attempt === 0) {
            apple = await options.appleProof();
            assertCurrent();
            continue;
          }
          // These rejections happen before the server creates a deletion receipt.
          // Discard the old bearer so a new login can begin with a fresh session.
          if (
            [
              "recent_login_required",
              "auth_required",
              "apple_identity_mismatch",
              "storage_cleanup_required",
            ].includes(code)
          )
            await options.remove();
          throw deletionIssue(
            typeof code === "string" ? code : "deletion_unavailable",
            "Deletion could not finish. Retry from this screen.",
          );
        }
        if (!pending.remoteDeleted)
          throw deletionIssue(
            "deletion_unavailable",
            "Deletion was not confirmed. Retry from this screen.",
          );
      }
      assertCurrent();
      // The callback intentionally signs out and resets local stores, changing
      // the connection revision. It runs only after an explicit server receipt.
      await clearLocal();
      await options.remove();
    } finally {
      busy = false;
    }
  };
}
