/**
 * Cache tag for "official standings" data: leaderboard + player profiles.
 * Invalidated only when a session locks/unlocks, its tags change, or it
 * is deleted — live-game mutations do not bust it, by design.
 * See lib/handlers.ts invalidateStandings.
 */
export const STANDINGS_TAG = "standings"
