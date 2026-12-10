import { deletePlayerHand } from "@/lib/handlers";
import { NextRequest, NextResponse } from "next/server";

/** Delete one hand-counter entry by its id. There is no update. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const idNum = Number.parseInt(id)
    if (Number.isNaN(idNum)) return NextResponse.json({ error: "Invalid entry id" }, { status: 400 })

    const res = await deletePlayerHand(idNum)
    if (res.error) {
      const status = res.error === "Hand entry not found" ? 404 : 500
      return NextResponse.json({ error: res.error }, { status })
    }
    return new NextResponse(null, { status: 204 })
  }
  catch (e) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
