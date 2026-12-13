import { ServiceError } from "./serviceResponse";
export type PlayerAiCredential = {
  userId: string;
  accessToken: string;
  revision: number;
};
export type PlayerAiSession = {
  error?: unknown;
  data: { session: { user: { id: string }; access_token: string } };
  accountRevision: number;
};
/** Uses the existing player session. The backend independently verifies its bearer token. */
export function createPlayerAiAccount(
  connection: {
    getAiCredential(): Promise<PlayerAiCredential>;
    getRevision(): number;
  } | null,
) {
  return async (): Promise<PlayerAiSession> => {
    if (!connection)
      throw new ServiceError(
        "Player accounts are unavailable. Try again later.",
        "auth_unavailable",
      );
    try {
      const value = await connection.getAiCredential();
      if (connection.getRevision() !== value.revision)
        throw new ServiceError(
          "Your account changed. Retry your request.",
          "account_changed",
        );
      return {
        data: {
          session: { user: { id: value.userId }, access_token: value.accessToken },
        },
        accountRevision: value.revision,
      };
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      const code =
        error && typeof error === "object" && "code" in error ? error.code : undefined;
      if (code === "account_changed")
        throw new ServiceError(
          "Your account changed. Retry your request.",
          "account_changed",
        );
      if (code === "auth_required")
        throw new ServiceError(
          "Sign in to your player account to use AI.",
          "auth_required",
        );
      throw new ServiceError(
        "Player accounts are temporarily unavailable. Try again later.",
        "auth_unavailable",
      );
    }
  };
}
