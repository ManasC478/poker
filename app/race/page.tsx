import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import Page from "@/components/page"
import { NetRaceChart } from "@/components/net-race"
import { getNetRace } from "@/lib/data"

export const dynamic = "force-dynamic"

export default async function RacePage({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | undefined }>
}) {
  const query = await searchParams
  const parsed = query.year === undefined ? 2026 : Number.parseInt(query.year, 10)
  const year = Number.isNaN(parsed) ? 2026 : parsed
  const race = await getNetRace(year)

  return (
    <Page>
      <Link href={year === 2026 ? "/?year=2026" : "/"} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Leaderboard
      </Link>
      <h1 className="mb-1 text-3xl font-bold tracking-tight text-foreground">The {year} Race</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Cumulative Squad net, session by session. Press play.
      </p>
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
        <NetRaceChart race={race} year={year} />
      </section>
    </Page>
  )
}
