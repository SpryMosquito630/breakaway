import { readServiceResponse, ServiceError } from "./serviceResponse";
import { readAIUsage } from "./usage";

/** Authenticated usage is a metadata GET; it never uploads chat/media or starts inference. */
export async function readHostedServiceUsage(options: {
  base: string;
  feature: "coach" | "analysis";
  signal: AbortSignal;
  identity: () => Promise<{ userId: string; idToken: string; appCheckToken?: string }>;
  assertCurrent?: () => void;
  revalidateIdentity?: boolean;
  send: typeof fetch;
}) {
  options.assertCurrent?.();
  const owner = await options.identity();
  if (options.signal.aborted)
    throw Object.assign(new Error("Stopped"), { name: "AbortError" });
  options.assertCurrent?.();
  const response = await options.send(
    `${options.base}/usage?feature=${options.feature}`,
    {
      method: "GET",
      signal: options.signal,
      redirect: "error",
      headers: {
        Authorization: `Bearer ${owner.idToken}`,
        ...(owner.appCheckToken ? { "X-Firebase-AppCheck": owner.appCheckToken } : {}),
      },
    },
  );
  const value = await readServiceResponse<unknown>(response);
  if (options.signal.aborted)
    throw Object.assign(new Error("Stopped"), { name: "AbortError" });
  options.assertCurrent?.();
  if (options.revalidateIdentity && (await options.identity()).userId !== owner.userId)
    throw new ServiceError("Your analysis connection changed.", "account_changed");
  return readAIUsage(value);
}
