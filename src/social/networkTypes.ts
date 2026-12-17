import type { PracticeEvent } from "../progression/engine";
import type { AssessmentSkill } from "../domain/assessments";
export type SocialUser = { id: string; email: string; verified: boolean };
export type PublicPlayer = {
  kind: "real";
  id: string;
  name: string;
  handle: string;
  position?: string;
  avatarSeed: string;
  listed: boolean;
  followerCount: number | null;
  followingCount: number | null;
  isFollowing: boolean;
  weeklyXp: number;
  achievementCount: number | null;
};
export type SocialPage<T> = { items: T[]; nextCursor: string | null };
export type SharedStanding = { player: PublicPlayer; xp: number; rank: number };
export type SharedWeek = SocialPage<SharedStanding> & { start: string; end: string };
export type LeagueZone = "promotion" | "hold" | "demotion";
/** Generated league identity; device-local follows never create a social account. */
export type LeagueComputer = Omit<PublicPlayer, "kind"> & { kind: "computer" };
export type SharedLeagueStanding = {
  player: PublicPlayer | LeagueComputer;
  xp: number;
  rank: number;
  zone: LeagueZone;
};
export type SharedLeagueResult = {
  start: string;
  end: string;
  tier: number;
  rank: number;
  participantCount: number;
  xp: number;
  outcome: "promoted" | "held" | "demoted";
  nextTier: number;
  podium: boolean;
};
/** Server-owned weekly cohort; ranks include hidden members and are never renumbered. */
export type SharedLeague = {
  status: "unranked" | "active";
  tier: number;
  start: string;
  end: string;
  cohortId: string | null;
  participantCount: number;
  /** 18 is accepted only for a staged connection to the previous server policy. */
  capacity: 15 | 18;
  promotionCount: number;
  demotionCount: number;
  promotionRankEnd: number | null;
  demotionRankStart: number | null;
  items: SharedLeagueStanding[];
  nextCursor: null;
  personalRank: number | null;
  personalXp: number;
  history: SharedLeagueResult[];
  podiumCount: number;
};
export type PublicProfileInput = {
  name: string;
  handle: string;
  listed: boolean;
  position?: string;
};
export type SharedAchievement = {
  id: string;
  kind: "drills" | "days" | "minutes" | "variety";
  target: number;
  value: number;
  earnedAt: string | null;
};
export type PracticeSyncResult = { accepted: number; weeklyXp: number };
/** Highest earned level on a track; never includes locked levels or raw activity. */
export type SharedEarnedAchievement = {
  trackId: string;
  level: number;
};
export type SharedPlayerCard = {
  startingStats?: import("../domain/playerCardRatings").StartingStats;
  overall: number;
  tested: number;
  starting: boolean;
  skills: { id: AssessmentSkill; rating: number; starting: boolean }[];
};
/** Player-reported display summary; never an input to competitive XP or awards. */
export type PlayerProgressPublication = {
  totalXp: number;
  currentStreak: number;
  earnedAchievements: SharedEarnedAchievement[];
  /** Operational expiry only; private, and never projected to other players. */
  streakExpiresAt: number;
  playerCard: SharedPlayerCard;
};
/** Player-reported display data plus server-owned league facts; null is unavailable. */
export type SharedPlayerProgress = {
  totalXp: number | null;
  currentStreak: number | null;
  currentLeagueTier: number | null;
  topThreeFinishes: number | null;
  earnedAchievements: SharedEarnedAchievement[] | null;
  playerCard: SharedPlayerCard | null;
};
export type SocialNetwork = {
  requestEmailCode(email: string): Promise<void>;
  verifyEmailCode(email: string, token: string): Promise<SocialUser>;
  cancelEmailCode(): "cancelled" | "accepted" | "idle";
  signIn(email: string, password: string): Promise<SocialUser>;
  cancelPasswordSignIn(): "cancelled" | "accepted" | "idle";
  signUp(email: string, password: string): Promise<SocialUser>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  resendVerification(email?: string): Promise<void>;
  verifyEmail(email: string, token: string): Promise<SocialUser>;
  recoverPassword(email: string, token: string, newPassword: string): Promise<void>;
  getBlocked(cursor?: string | null, limit?: number): Promise<SocialPage<PublicPlayer>>;
  savePublicProfile(input: PublicProfileInput): Promise<PublicPlayer>;
  setPlayerAvatar(avatarSeed: string | null): Promise<PublicPlayer>;
  getPlayer(id: string): Promise<PublicPlayer | null>;
  getPlayerProgress(id: string): Promise<SharedPlayerProgress | null>;
  publishPlayerProgress(summary: PlayerProgressPublication): Promise<void>;
  searchPlayers(
    query: string,
    cursor?: string | null,
    limit?: number,
  ): Promise<SocialPage<PublicPlayer>>;
  getFollowing(
    id?: string,
    cursor?: string | null,
    limit?: number,
  ): Promise<SocialPage<PublicPlayer>>;
  getFollowers(
    id?: string,
    cursor?: string | null,
    limit?: number,
  ): Promise<SocialPage<PublicPlayer>>;
  setFollowing(id: string, desired: boolean): Promise<PublicPlayer | null>;
  blockPlayer(id: string): Promise<void>;
  unblockPlayer(id: string): Promise<void>;
  getWeeklyLeaderboard(
    scope?: "global" | "following",
    cursor?: string | null,
    limit?: number,
  ): Promise<SharedWeek>;
  getWeeklyLeague(): Promise<SharedLeague>;
  syncPractice(events: readonly PracticeEvent[]): Promise<PracticeSyncResult>;
  listAchievements(id?: string): Promise<SharedAchievement[]>;
};
