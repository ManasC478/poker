import { addPlayerHand } from "@/lib/handlers";
import { getSessionHandCounts } from "@/lib/data";
import { isHandType } from "@/lib/hand-types";
import { NextRequest, NextResponse } from "next/server";

/**
 * Hand-counter counts for one session, grouped by player + hand type.
 * Each group carries its entry `ids` (oldest first) so a client can
 * delete the most recent entry of a type.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const idNum = Number.parseInt(id)
    if (Number.isNaN(idNum)) return NextResponse.json({ error: "Invalid session id" }, { status: 400 })

    const counts = await getSessionHandCounts(idNum)
    return NextResponse.json(counts)
  }
  catch (e) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * Add one hand-counter entry: body `{ player_id, hand }` where `hand`
 * is a hand type (`high_card`, `pair`, …, `royal_flush`). Adding hands
 * happens from the session page, so the insert is session-scoped.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const idNum = Number.parseInt(id)
    if (Number.isNaN(idNum)) return NextResponse.json({ error: "Invalid session id" }, { status: 400 })

    const body = await req.json()
    const playerId = Number(body.player_id)
    if (!Number.isInteger(playerId)) {
      return NextResponse.json({ error: "Missing or invalid player_id" }, { status: 400 })
    }
    if (!isHandType(body.hand)) {
      return NextResponse.json({ error: `Invalid hand type: ${body.hand}` }, { status: 400 })
    }

    const res = await addPlayerHand(idNum, playerId, body.hand)
    if (res.error) return NextResponse.json({ error: res.error }, { status: 500 })
    return NextResponse.json({ id: res.id }, { status: 201 })
  } catch (e) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
