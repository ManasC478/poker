'use client'

import { Hand, MomentType, Player, PlayerHandCount, SessionDetail } from "@/lib/types"
import { ArrowLeft, Lock, X } from "lucide-react"
import Link from "next/link"
import { Button } from "./ui/button"
import { formatLongDate } from "@/lib/format"
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import SessionHands from "./session-hands"
import SessionHandChart from "./session-hand-chart"
import SessionHandCounter from "./session-hand-counter"
import SessionDetailView from "./session-detail"
import { useState } from "react"


export default function Session({
  session,
  players,
  momentTypes,
  hands,
  handCounts
}: {
  session: SessionDetail
  players: Player[]
  momentTypes: MomentType[]
  hands: Hand[]
  handCounts: PlayerHandCount[]
}) {
  const [error, setError] = useState<string | null>(null)
  return (
    <div>
      <Link
        href={`/calendar?date=${session.date}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to calendar
      </Link>

      {error && (
        <div className="flex items-center justify-between mb-4 rounded-lg bg-destructive/15 px-3 py-2 text-sm text-destructive">
          <p>{error}</p>
          <Button size="icon" variant="destructive" onClick={() => setError(null)}>
            <X />
          </Button>
        </div>
      )}


      <header className="mb-8 space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">Session</p>
        <div className="flex items-center gap-2">
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {formatLongDate(session.date)}
          </h1>
          {
            session.locked && (
              <Tooltip>
                <TooltipTrigger>
                  <Lock className="inline text-destructive" />
                </TooltipTrigger>
                <TooltipContent><p>Session buy-ins and cash-outs are locked.</p></TooltipContent>
              </Tooltip>
            )
          }
        </div>
      </header>
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="hands">Hands</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <div className="space-y-6">
            {session.locked && handCounts.some((c) => c.count > 0) && (
              <SessionHandChart counts={handCounts} />
            )}
            <SessionDetailView session={session} players={players} momentTypes={momentTypes} setError={setError} />
          </div>
        </TabsContent>
        <TabsContent value="hands">
          <div className="space-y-6">
            <SessionHandCounter session={session} initialCounts={handCounts} setError={setError} />
            <SessionHands session={session} players={players} setError={setError} hands={hands} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
