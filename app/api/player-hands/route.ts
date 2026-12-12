import {
  getPlayerHandTypeCounts,
  getPlayerSessionHandCounts,
  getSessionHandCounts,
} from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";

/**
 * Aggregated hand-counter query. The grouping follows the filter, and
 * every response is a complete grid — all hand types always present,
 * count 0 where no entries exist:
 *
 * - `?session_id={id}` — that session's counts, grouped by player + hand
 *   type (same as `GET /api/sessions/{id}/player-hands`).
 * - `?player_id={id}&group=hand` — that player's counts across all
 *   sessions, grouped by hand type only.
 * - `?player_id={id}&group=session` — that player's counts grouped by
 *   session + hand type, newest session first.
 *
 * Counts cover every session, Squad or not. (The profile page applies
 * its Squad-only rule itself; this endpoint is the raw aggregate.)
 */
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams
    const sessionIdParam = params.get("session_id")
    const playerIdParam = params.get("player_id")
    const group = params.get("group")

    if (sessionIdParam !== null) {
      const sessionId = Number.parseInt(sessionIdParam)
      if (Number.isNaN(sessionId)) {
        return NextResponse.json({ error: "Invalid session_id" }, { status: 400 })
      }
      return NextResponse.json(await getSessionHandCounts(sessionId))
    }

    if (playerIdParam !== null) {
      const playerId = Number.parseInt(playerIdParam)
      if (Number.isNaN(playerId)) {
        return NextResponse.json({ error: "Invalid player_id" }, { status: 400 })
      }
      if (group === "session") {
        return NextResponse.json(await getPlayerSessionHandCounts(playerId))
      }
      if (group === "hand") {
        return NextResponse.json(await getPlayerHandTypeCounts(playerId))
      }
      return NextResponse.json(
        { error: 'Missing or invalid group: expected "hand" or "session"' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: "Missing session_id or player_id query parameter" },
      { status: 400 }
    )
  }
  catch (e) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
