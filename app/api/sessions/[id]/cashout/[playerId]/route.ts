import { updateCashOut } from "@/lib/handlers"
import { NextRequest, NextResponse } from "next/server"


export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string, playerId: string }> }
) {
  try {
    const { id, playerId } = await params
    const idNum = Number.parseInt(id)
    const playerIdNum = Number.parseInt(playerId)
    const body = await req.json()

    // 0 is a valid cash-out (busted player) — only reject a missing,
    // non-numeric, or negative amount. A falsy check here made it
    // impossible to ever set a cash-out back to $0.
    if (typeof body.amount !== "number" || Number.isNaN(body.amount) || body.amount < 0) {
      return NextResponse.json({ error: "Amount must be a number greater than or equal to 0" }, { status: 400 })
    }
    const res = await updateCashOut(idNum, playerIdNum, body.amount)
    if (res.error) throw new Error(res.error)
    return new Response(null, { status: 204 })
  } catch (e) {
    console.log(e.message)
    return NextResponse.json({ error: 'Internal server error: ' + e.message }, { status: 500 })
  }
}
