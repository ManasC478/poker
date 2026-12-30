import { getLeaderboard } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const yearParam = req.nextUrl.searchParams.get("year")
  const year = yearParam === null ? null : Number.parseInt(yearParam, 10)
  if (year !== null && (Number.isNaN(year) || year < 2000 || year > 2100)) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 })
  }
  const leaderboard = await getLeaderboard(year)
  return NextResponse.json(leaderboard)
}
