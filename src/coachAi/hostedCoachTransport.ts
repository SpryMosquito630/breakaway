import { readServiceResponse, ServiceError } from "./serviceResponse";
import type { AgeBand } from "../domain/model";
import { assertHostedCoachAge, assertHostedCoachBody } from "./hostedCoachEligibility";

/** Separate from video transport: a verified guest can access only bounded hosted chat. */
export async function requestHostedCoach<T>(options: {
  base: string;
  body: string;
  signal: AbortSignal;
  requestId: string;
  expectedScope: string;
  currentScope: () => string;
  currentAgeBand: () => AgeBand | undefined;
  currentPermission: () => boolean;
  currentPermissionRevision: () => number;
  identity: () => Promise<{ userId: string; idToken: string; appCheckToken?: string }>;
  send: typeof fetch;
}) {
  const expectedPermissionRevision = options.currentPermissionRevision();
  const permission = () => {
    if (
      !options.currentPermission() ||
      options.currentPermissionRevision() !== expectedPermissionRevision
    )
      throw new ServiceError(
        "OpenAI Coach permission is required before sending. Built-in guidance is available.",
        "permission_required",
      );
  };
  permission();
  assertHostedCoachAge(options.currentAgeBand());
  assertHostedCoachBody(options.body);
  if (options.currentScope() !== options.expectedScope)
    throw new ServiceError(
      "Your Coach connection changed. Send again to review sharing.",
      "account_changed",
    );
  const identity = await options.identity();
  if (options.signal.aborted)
    throw Object.assign(new Error("Request stopped."), { name: "AbortError" });
  assertHostedCoachAge(options.currentAgeBand());
  permission();
  if (options.currentScope() !== options.expectedScope)
    throw new ServiceError(
      "Your Coach connection changed. Send again to review sharing.",
      "account_changed",
    );
  const response = await options.send(`${options.base}/chat`, {
    method: "POST",
    body: options.body,
    signal: options.signal,
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${identity.idToken}`,
      "X-Request-ID": options.requestId,
      ...(identity.appCheckToken
        ? { "X-Firebase-AppCheck": identity.appCheckToken }
        : {}),
    },
  });
  try {
    return await readServiceResponse<T>(response);
  } finally {
    if (options.signal.aborted)
      throw Object.assign(new Error("Request stopped."), { name: "AbortError" });
    permission();
    assertHostedCoachAge(options.currentAgeBand());
    if (options.currentScope() !== options.expectedScope)
      throw new ServiceError(
        "Your Coach connection changed. Send again to review sharing.",
        "account_changed",
      );
  }
}
