'use client'

import { useMemo } from "react"
import { HAND_TYPES, HAND_TYPE_LABELS } from "@/lib/hand-types"
import type { HandType, PlayerHandCount } from "@/lib/types"

/**
 * Player colors, assigned by player_id so a player keeps the same color
 * across sessions. 12 slots keep the current crew collision-free.
 */
const PLAYER_COLORS = [
  "#f59e0b", // amber
  "#38bdf8", // sky
  "#a78bfa", // violet
  "#34d399", // emerald
  "#fb7185", // rose
  "#facc15", // yellow
  "#2dd4bf", // teal
  "#f472b6", // pink
  "#60a5fa", // blue
  "#a3e635", // lime
  "#fb923c", // orange
  "#e879f9", // fuchsia
]

function colorForPlayer(playerId: number): string {
  return PLAYER_COLORS[playerId % PLAYER_COLORS.length]
}

/** Short axis labels — full names don't fit 10 columns on a phone. */
const SHORT_LABELS: Record<HandType, string> = {
  high_card: "High",
  pair: "Pair",
  two_pair: "2 Pair",
  three_of_a_kind: "Trips",
  straight: "Straight",
  flush: "Flush",
  full_house: "Full",
  four_of_a_kind: "Quads",
  straight_flush: "Str. Fl.",
  royal_flush: "Royal",
}

/**
 * Locked-session recap chart: one stacked bar per hand type (weakest to
 * strongest), segments colored by player. Rendered on the Overview tab
 * once the session is locked and at least one hand was tracked — the
 * caller decides visibility.
 */
export default function SessionHandChart({ counts }: { counts: PlayerHandCount[] }) {
  const { players, byType, maxTotal } = useMemo(() => {
    const playerMap = new Map<number, { player_id: number; name: string; nickname: string | null }>()
    const byType = new Map<HandType, PlayerHandCount[]>()
    for (const row of counts) {
      if (!playerMap.has(row.player_id)) {
        playerMap.set(row.player_id, { player_id: row.player_id, name: row.name, nickname: row.nickname })
      }
      const rows = byType.get(row.hand) ?? []
      rows.push(row)
      byType.set(row.hand, rows)
    }
    const players = [...playerMap.values()].sort((a, b) => a.name.localeCompare(b.name))
    const maxTotal = Math.max(
      1,
      ...HAND_TYPES.map((hand) => (byType.get(hand) ?? []).reduce((sum, r) => sum + r.count, 0))
    )
    return { players, byType, maxTotal }
  }, [counts])

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-card-foreground">Hands</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Hand types tracked this session, stacked by player.
      </p>

      <div className="mt-5 flex h-44 items-stretch gap-1.5 border-b border-border px-0.5 sm:gap-2.5">
        {HAND_TYPES.map((hand) => {
          const rows = byType.get(hand) ?? []
          const total = rows.reduce((sum, r) => sum + r.count, 0)
          // Stack in player order, first player at the bottom.
          const segments = players
            .map((player) => rows.find((r) => r.player_id === player.player_id))
            .filter((r): r is PlayerHandCount => !!r && r.count > 0)
          return (
            <div key={hand} className="flex flex-1 flex-col">
              <p className="h-5 text-center text-xs font-semibold tabular-nums text-foreground">
                {total > 0 ? total : ""}
              </p>
              <div className="relative flex-1">
                <div
                  className="absolute bottom-0 flex w-full flex-col-reverse overflow-hidden rounded-t"
                  style={{ height: `${(total / maxTotal) * 100}%` }}
                >
                  {segments.map((segment) => (
                    <div
                      key={segment.player_id}
                      title={`${segment.nickname ?? segment.name} · ${HAND_TYPE_LABELS[hand]} ×${segment.count}`}
                      className="flex items-center justify-center"
                      style={{
                        height: `${(segment.count / total) * 100}%`,
                        backgroundColor: colorForPlayer(segment.player_id),
                      }}
                    >
                      {/* Segment height as a share of the tallest bar —
                          below ~9% there isn't room for a legible number. */}
                      {segment.count / maxTotal >= 0.09 && (
                        <span className="text-[11px] font-semibold leading-none text-black/65">
                          {segment.count}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-1.5 flex gap-1.5 px-0.5 sm:gap-2.5">
        {HAND_TYPES.map((hand) => (
          <span
            key={hand}
            className="flex-1 overflow-hidden text-center text-[10px] leading-tight text-muted-foreground"
          >
            {SHORT_LABELS[hand]}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
        {players.map((player) => (
          <span key={player.player_id} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: colorForPlayer(player.player_id) }}
            />
            {player.nickname ?? player.name}
          </span>
        ))}
      </div>
    </section>
  )
}
