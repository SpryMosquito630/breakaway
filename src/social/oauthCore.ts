export type AccountOAuthProvider = "google" | "apple";
export type OAuthProof = { verifier: string; challenge: string; state: string };
export type OAuthBrowserResult = { type: string; url?: string };
export type OAuthRuntime = {
  redirectUri: string;
  createProof(): Promise<OAuthProof>;
  open(url: string, redirectUri: string): Promise<OAuthBrowserResult>;
  dismiss(): void;
};
export function oauthIssue(code: string) {
  return Object.assign(new Error(code), { code });
}
/** Exact callback destination plus a per-attempt nonce; never accept token fragments. */
export function oauthCodeFromCallback(value: string, redirectUri: string, state: string) {
  let callback: URL, expected: URL;
  try {
    callback = new URL(value);
    expected = new URL(redirectUri);
  } catch {
    throw oauthIssue("oauth_callback_invalid");
  }
  if (
    callback.protocol !== expected.protocol ||
    callback.host !== expected.host ||
    callback.pathname !== expected.pathname ||
    callback.username ||
    callback.password ||
    callback.hash ||
    callback.searchParams.getAll("breakaway_state").length !== 1 ||
    callback.searchParams.get("breakaway_state") !== state
  )
    throw oauthIssue("oauth_callback_invalid");
  for (const [key, value] of expected.searchParams) {
    if (
      callback.searchParams.getAll(key).length !== 1 ||
      callback.searchParams.get(key) !== value
    )
      throw oauthIssue("oauth_callback_invalid");
  }
  if (callback.searchParams.has("error")) throw oauthIssue("oauth_provider_error");
  const codes = callback.searchParams.getAll("code");
  if (codes.length !== 1 || !codes[0] || codes[0].length > 4096)
    throw oauthIssue("oauth_callback_invalid");
  return codes[0];
}

/** Browser OAuth is prepared for installed native builds only; email works in web/Expo Go. */
export function oauthNeedsInstalledApp(platform: string, executionEnvironment: string) {
  return platform === "web" || executionEnvironment === "storeClient";
}
