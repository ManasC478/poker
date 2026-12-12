'use client'

import { Dispatch, SetStateAction, useMemo, useRef, useState } from "react"
import { Minus, Plus } from "lucide-react"
import { Button } from "./ui/button"
import { HAND_TYPES, HAND_TYPE_LABELS, handStrength } from "@/lib/hand-types"
import { deletePlayerHand, postPlayerHand } from "@/lib/actions-http"
import type { HandType, PlayerHandCount, SessionDetail } from "@/lib/types"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"
import { Table, TableBody, TableCell, TableRow } from "./ui/table"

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
        <Accordion multiple className="space-y-2 border-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {participants.map((player) => {
            const counts = idsByPlayer[player.player_id]
            return (
              <AccordionItem key={player.player_id} value={player.player_id}>
                <AccordionTrigger>{player.name}</AccordionTrigger>
                <AccordionContent>
                  <Table>
                    <TableBody>
                      {HAND_TYPES.map((hand) => (
                        <TableRow key={hand}>
                          <TableCell>{HAND_TYPE_LABELS[hand]} <span className="tabular-nums text-muted-foreground">x{counts[hand]?.length || 0}</span></TableCell>
                          <TableCell className="space-x-2">
                            <Button variant="outline" onClick={() => handleDecrement(player.player_id, hand)}><Minus /></Button>
                            <Button variant="outline" onClick={() => handleAdd(player.player_id, hand)}><Plus /></Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      )
      }
    </section >
  )
}
