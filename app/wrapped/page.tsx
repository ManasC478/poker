import Page from "@/components/page"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { WRAPPED_ENTRIES, WRAPPED_YEAR, wrappedUrl } from "@/lib/wrapped"
import { Gift, Music } from "lucide-react"

export default function WrappedPage() {
  return (
    <Page>
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Gift className="size-6 text-primary" />
          Poker Wrapped {WRAPPED_YEAR}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every regular&apos;s year in review. Tap a card, turn the sound on.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {WRAPPED_ENTRIES.map((entry) => {
          const card = (
            <div
              className={cn(
                "flex h-full flex-col justify-between gap-6 rounded-2xl bg-gradient-to-br p-4 text-white shadow-sm transition-transform",
                entry.gradient,
                entry.ready
                  ? "hover:scale-[1.02] active:scale-[0.99]"
                  : "opacity-60 saturate-50",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider">
                  #{entry.rank}
                </span>
                <span
                  className={cn(
                    "text-sm font-bold tabular-nums",
                    entry.net >= 0 ? "text-emerald-300" : "text-red-300",
                  )}
                >
                  {formatSigned(entry.net)}
                </span>
              </div>

              <div>
                <div className="text-lg font-extrabold leading-tight sm:text-xl">
                  {entry.nickname}
                </div>
                <div className="text-xs font-medium uppercase tracking-widest text-white/70">
                  {entry.archetype}
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs text-white/85">
                  <Music className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {entry.ready
                      ? `${entry.anthem}${entry.artist ? ` — ${entry.artist}` : ""}`
                      : "Coming soon"}
                  </span>
                </div>
              </div>
            </div>
          )

          return entry.ready ? (
            <a
              key={entry.playerId}
              href={wrappedUrl(entry)}
              className="block"
              aria-label={`${entry.name}'s ${WRAPPED_YEAR} Poker Wrapped`}
            >
              {card}
            </a>
          ) : (
            <div key={entry.playerId} aria-label={`${entry.name}'s Wrapped coming soon`}>
              {card}
            </div>
          )
        })}
      </div>
    </Page>
  )
}
