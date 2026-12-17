import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as AppleAuthentication from "expo-apple-authentication";
import { oauthIssue } from "./oauthCore";
import {
  appleNeedsInstalledApp,
  createAppleProof,
  type NativeAppleRuntime,
} from "./nativeAppleCore";

export function accountAppleRuntime(): NativeAppleRuntime {
  if (appleNeedsInstalledApp(Platform.OS, Constants.executionEnvironment))
    throw oauthIssue("apple_requires_installed_ios");
  return {
    createProof: () =>
      createAppleProof(
        () =>
          Array.from(Crypto.getRandomBytes(32), (byte) =>
            byte.toString(16).padStart(2, "0"),
          ).join(""),
        (value) =>
          Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value, {
            encoding: Crypto.CryptoEncoding.HEX,
          }),
      ),
    async authenticate(proof, assertCurrent) {
      if (!(await AppleAuthentication.isAvailableAsync()))
        throw oauthIssue("apple_unavailable");
      assertCurrent();
      try {
        return await AppleAuthentication.signInAsync({
          requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
          nonce: proof.hashedNonce,
          state: proof.state,
        });
      } catch (failure) {
        if ((failure as { code?: string })?.code === "ERR_REQUEST_CANCELED")
          throw oauthIssue("oauth_cancelled");
        throw failure;
      }
    },
    // AuthenticationServices has no programmatic cancel API. The connection's
    // revision fence discards a late native result after Back, signout or age change.
    dismiss() {},
  };
}
