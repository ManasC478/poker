/**
 * Cache tag for "official standings" data: leaderboard + player profiles.
 * Invalidated only when a session locks/unlocks (plus rare edits to
 * already-locked sessions) — live-game buy-in/cash-out mutations do not
 * bust it, by design. See lib/data.ts getLeaderboard/getPlayerProfile.
 */
export const STANDINGS_TAG = "standings"
