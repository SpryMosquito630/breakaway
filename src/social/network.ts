import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { registerFeatureReset } from "../features/resetRegistry";
import { socialConfig } from "./networkConfig";
import { createSocialConnection } from "./networkCore";
import { syncSharedPractice } from "./networkSync";
import { parseSharedLeague } from "./leagueResponse";
import { parseSharedPlayerProgress } from "./playerProgressResponse";
import { publishSharedPlayerProgress } from "./playerProgressPublication";
import { parseAvatarSeed } from "../avatar/preset";
import { bindUnboundAvatar } from "../avatar/preset";
import { playerAvatarStore } from "../avatar/store";
import type { PublicPlayer } from "./networkTypes";
import type { SocialNetwork } from "./networkTypes";
export type {
  PublicPlayer,
  SocialPage,
  SocialUser,
  SharedStanding,
  SharedWeek,
  SharedLeague,
  SharedAchievement,
  SharedEarnedAchievement,
  SharedPlayerProgress,
  PlayerProgressPublication,
  SharedPlayerCard,
} from "./networkTypes";
const key = "breakaway-social-account-v1";
export const socialConnection = socialConfig
  ? createSocialConnection({
      apiKey: socialConfig.key,
      endpoint: socialConfig.url,
      send: (input, init) => fetch(input, init),
      read: async () =>
        Platform.OS === "web"
          ? sessionStorage.getItem(key)
          : SecureStore.getItemAsync(key),
      write: async (value) => {
        if (Platform.OS === "web") sessionStorage.setItem(key, value);
        else
          await SecureStore.setItemAsync(key, value, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          });
      },
      remove: async () => {
        if (Platform.OS === "web") sessionStorage.removeItem(key);
        else await SecureStore.deleteItemAsync(key);
      },
    })
  : null;
function connection() {
  if (!socialConnection) throw Error("Shared players are not connected in this build.");
  return socialConnection;
}
function call<T>(action: string, body: unknown) {
  return connection().call<T>(action, body);
}
export const socialNetwork: SocialNetwork = {
  requestEmailCode: (email) => connection().requestEmailCode(email),
  verifyEmailCode: (email, code) => connection().verifyEmailCode(email, code),
  cancelEmailCode: () => socialConnection?.cancelEmailCode() ?? "idle",
  signIn: (email, password) => connection().signIn(email, password),
  cancelPasswordSignIn: () => socialConnection?.cancelPasswordSignIn() ?? "idle",
  signUp: (email, password) => connection().signUp(email, password),
  signOut: async () => {
    if (socialConnection) await socialConnection.signOut();
  },
  resetPassword: (email) => connection().resetPassword(email),
  resendVerification: (email) => connection().resendVerification(email),
  verifyEmail: (email, code) => connection().verifyEmail(email, code),
  recoverPassword: (email, code, password) =>
    connection().recoverPassword(email, code, password),
  savePublicProfile: async (profile) => {
    const active = connection();
    const scope = active.getRevision();
    const player = await active.call<PublicPlayer>("savePublicProfile", profile, scope);
    active.assertAccess(scope);
    if (profile.listed && player.listed) {
      await playerAvatarStore.update((identity) => {
        active.assertAccess(scope);
        return bindUnboundAvatar(identity, player.id);
      });
      active.assertAccess(scope);
    }
    return player;
  },
  setPlayerAvatar: (avatarSeed) => {
    if (avatarSeed !== null && !parseAvatarSeed(avatarSeed))
      return Promise.reject(Error("Choose a valid avatar."));
    return call("setPlayerAvatar", { avatarSeed });
  },
  getPlayer: (id) => call("getPlayer", { id }),
  getPlayerProgress: async (id) =>
    parseSharedPlayerProgress(await call<unknown>("getPlayerProgress", { id })),
  publishPlayerProgress: (summary) => publishSharedPlayerProgress(connection(), summary),
  searchPlayers: (query, cursor, limit) =>
    call("searchPlayers", { query, cursor, limit: limit ?? 20 }),
  getFollowing: (id, cursor, limit) =>
    call("getFollowing", { id, cursor, limit: limit ?? 20 }),
  getFollowers: (id, cursor, limit) =>
    call("getFollowers", { id, cursor, limit: limit ?? 20 }),
  setFollowing: (id, desired) => call("setFollowing", { id, desired }),
  getBlocked: (cursor, limit) => call("getBlocked", { cursor, limit: limit ?? 20 }),
  blockPlayer: async (id) => {
    await call("blockPlayer", { id });
  },
  unblockPlayer: async (id) => {
    await call("unblockPlayer", { id });
  },
  getWeeklyLeaderboard: (scope = "global", cursor, limit) =>
    call("getWeeklyLeaderboard", { scope, cursor, limit: limit ?? 20 }),
  getWeeklyLeague: async () =>
    parseSharedLeague(await call<unknown>("getWeeklyLeague", {})),
  syncPractice: (events) => syncSharedPractice(connection(), events),
  listAchievements: (id) => call("listAchievements", { id }),
};
registerFeatureReset("social-account", async () => {
  if (socialConnection) await socialConnection.signOut();
  else if (Platform.OS === "web") sessionStorage.removeItem(key);
  else await SecureStore.deleteItemAsync(key);
});
