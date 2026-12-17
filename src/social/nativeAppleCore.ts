import { oauthIssue } from "./oauthCore";
export type NativeAppleProof = { rawNonce: string; hashedNonce: string; state: string };
export type NativeAppleCredential = {
  identityToken: string | null;
  authorizationCode?: string | null;
  state: string | null;
};
export type NativeAppleRuntime = {
  createProof(): Promise<NativeAppleProof>;
  authenticate(
    proof: Pick<NativeAppleProof, "hashedNonce" | "state">,
    assertCurrent: () => void,
  ): Promise<NativeAppleCredential>;
  dismiss(): void;
};
/** Keep the production audience restricted to Breakaway's own bundle; never allow Expo Go. */
export function appleNeedsInstalledApp(platform: string, executionEnvironment: string) {
  return platform !== "ios" || executionEnvironment === "storeClient";
}
export async function createAppleProof(
  randomHex: () => string,
  sha256Hex: (value: string) => Promise<string>,
): Promise<NativeAppleProof> {
  const rawNonce = randomHex();
  const state = randomHex();
  const hashedNonce = await sha256Hex(rawNonce);
  const proof = { rawNonce, hashedNonce, state };
  assertAppleProof(proof);
  return proof;
}
export function assertAppleProof(proof: NativeAppleProof) {
  if (
    ![proof.rawNonce, proof.hashedNonce, proof.state].every(
      (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value),
    )
  )
    throw oauthIssue("oauth_callback_invalid");
}
