import { Leaderboard } from "@/components/leaderboard"
import { getLeaderboard } from "@/lib/data"
import Page from "@/components/page"

export const dynamic = "force-dynamic"

export default async function LeaderboardPage({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | undefined }>
}) {
  const query = await searchParams
  const parsed = query.year === undefined ? null : Number.parseInt(query.year, 10)
  const year = parsed !== null && !Number.isNaN(parsed) ? parsed : null
  const { entries, sessions, biggestPot } = await getLeaderboard(year)

  return (
    <Page>
      <Leaderboard entries={entries} sessionCount={sessions} biggestPot={biggestPot} year={year} />
    </Page>
  )
}
