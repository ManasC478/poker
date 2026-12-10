'use client'

import { Dispatch, SetStateAction, useMemo, useRef, useState } from "react"
import { Minus, Plus } from "lucide-react"
import { Button } from "./ui/button"
import { HAND_TYPES, HAND_TYPE_LABELS, handStrength } from "@/lib/hand-types"
import { deletePlayerHand, postPlayerHand } from "@/lib/actions-http"
import type { HandType, PlayerHandCount, SessionDetail } from "@/lib/types"

/**
 * Hand counter for one session: log the type of hand each player got
 * (pair, flush, …) with a tap, without recording the full hand.
 *
 * Counts are grouped by player + hand type. The minus on a chip deletes
 * the most recent entry of that type for that player. Updates are
 * optimistic — the tap lands instantly and rolls back if the API call
 * fails — because this gets used mid-game.
 */
export default function SessionHandCounter({
  session,
  initialCounts,
  setError,
}: {
  session: SessionDetail
  initialCounts: PlayerHandCount[]
  setError: Dispatch<SetStateAction<string | null>>
}) {
  // Entry ids per player + hand type; the count is the array length.
  // Negative ids are optimistic entries still waiting on the API.
  const [idsByPlayer, setIdsByPlayer] = useState<Record<number, Partial<Record<HandType, number[]>>>>(() => {
    const initial: Record<number, Partial<Record<HandType, number[]>>> = {}
    for (const group of initialCounts) {
      initial[group.player_id] = { ...initial[group.player_id], [group.hand]: [...group.ids] }
    }
    return initial
  })
  const [addingFor, setAddingFor] = useState<number | null>(null)
  const tempId = useRef(0)

  const participants = useMemo(
    () => [...session.results].sort((a, b) => a.name.localeCompare(b.name)),
    [session.results]
  )

  async function handleAdd(playerId: number, hand: HandType) {
    setError(null)
    const pendingId = --tempId.current
    setIdsByPlayer((prev) => ({
      ...prev,
      [playerId]: {
        ...prev[playerId],
        [hand]: [...(prev[playerId]?.[hand] ?? []), pendingId],
      },
    }))
    try {
      const { id } = await postPlayerHand(session.id, playerId, hand)
      setIdsByPlayer((prev) => ({
        ...prev,
        [playerId]: {
          ...prev[playerId],
          [hand]: (prev[playerId]?.[hand] ?? []).map((entryId) => (entryId === pendingId ? id : entryId)),
        },
      }))
    } catch (e) {
      setIdsByPlayer((prev) => ({
        ...prev,
        [playerId]: {
          ...prev[playerId],
          [hand]: (prev[playerId]?.[hand] ?? []).filter((entryId) => entryId !== pendingId),
        },
      }))
      setError(e instanceof Error ? e.message : "Failed to add hand")
    }
  }

  async function handleDecrement(playerId: number, hand: HandType) {
    const ids = idsByPlayer[playerId]?.[hand] ?? []
    const entryId = ids[ids.length - 1]
    // Nothing to remove, or the latest entry is still saving — wait for it.
    if (entryId === undefined || entryId < 0) return
    setError(null)
    setIdsByPlayer((prev) => ({
      ...prev,
      [playerId]: {
        ...prev[playerId],
        [hand]: (prev[playerId]?.[hand] ?? []).slice(0, -1),
      },
    }))
    try {
      await deletePlayerHand(entryId)
    } catch (e) {
      setIdsByPlayer((prev) => ({
        ...prev,
        [playerId]: {
          ...prev[playerId],
          [hand]: [...(prev[playerId]?.[hand] ?? []), entryId],
        },
      }))
      setError(e instanceof Error ? e.message : "Failed to remove hand")
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-card-foreground">Hand counter</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Log the type of hand each player got — just the type, not the full hand.
      </p>

      {participants.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No players in this session yet — hands can be logged once someone has bought in.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {participants.map((player) => {
            const counts = idsByPlayer[player.player_id] ?? {}
            const hitTypes = (Object.keys(counts) as HandType[])
              .filter((hand) => (counts[hand]?.length ?? 0) > 0)
              .sort((a, b) => handStrength(b) - handStrength(a))
            const adding = addingFor === player.player_id
            return (
              <li key={player.player_id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">
                      {player.nickname ?? player.name}
                    </p>
                    {hitTypes.length === 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">No hands yet</p>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {hitTypes.map((hand) => (
                          <span
                            key={hand}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-background py-0.5 pl-2.5 pr-1 text-xs text-foreground"
                          >
                            {HAND_TYPE_LABELS[hand]}
                            <span className="font-semibold tabular-nums">×{counts[hand]!.length}</span>
                            <button
                              type="button"
                              aria-label={`Remove one ${HAND_TYPE_LABELS[hand]} for ${player.name}`}
                              onClick={() => handleDecrement(player.player_id, hand)}
                              className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <Minus className="size-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant={adding ? "secondary" : "outline"}
                    size="sm"
                    aria-expanded={adding}
                    onClick={() => setAddingFor(adding ? null : player.player_id)}
                  >
                    <Plus className="size-4" /> Hand
                  </Button>
                </div>

                {adding && (
                  <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {HAND_TYPES.map((hand) => (
                      <Button
                        key={hand}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="justify-start"
                        onClick={() => handleAdd(player.player_id, hand)}
                      >
                        {HAND_TYPE_LABELS[hand]}
                        {(counts[hand]?.length ?? 0) > 0 && (
                          <span className="ml-auto tabular-nums text-muted-foreground">
                            ×{counts[hand]!.length}
                          </span>
                        )}
                      </Button>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
