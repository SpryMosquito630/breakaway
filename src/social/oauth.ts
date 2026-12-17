import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { makeRedirectUri } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { oauthIssue, oauthNeedsInstalledApp, type OAuthRuntime } from "./oauthCore";

function randomHex(bytes: number) {
  return Array.from(Crypto.getRandomBytes(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
export function accountOAuthRuntime(): OAuthRuntime {
  if (oauthNeedsInstalledApp(Platform.OS, Constants.executionEnvironment))
    throw oauthIssue("oauth_requires_build");
  const redirectUri = makeRedirectUri({ scheme: "breakaway", path: "auth/callback" });
  return {
    redirectUri,
    async createProof() {
      const verifier = randomHex(32);
      const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        verifier,
        {
          encoding: Crypto.CryptoEncoding.BASE64,
        },
      );
      return {
        verifier,
        challenge: digest.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
        state: randomHex(32),
      };
    },
    open: (url, redirect) => WebBrowser.openAuthSessionAsync(url, redirect),
    dismiss: () => WebBrowser.dismissAuthSession(),
  };
}
