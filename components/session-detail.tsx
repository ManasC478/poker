"use client"

import { Dispatch, SetStateAction, useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  DollarSign,
  HandCoins,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  User,
  UserPlus,
  WalletCards,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { MomentRow, MomentType, Player, PlayerHandCount, SessionDetail } from "@/lib/types"
import { formatMoney, formatSigned, formatTime } from "@/lib/format"
import NumberInput from "./number-input"
import { Badge } from "./ui/badge"
import { settleUp } from "@/lib/utils"
import { ScrollArea } from "./ui/scroll-area"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"
import { Card, CardContent } from "./ui/card"
import SessionMetaForm from "./session-meta-form"
import { deleteBuyIn, deleteSession, patchSessionLock, postBuyIn, postMoment, postMomentType, postPlayer, putBuyIn, putSessionCashOut } from "@/lib/actions-http"
import SessionHandChart from "./session-hand-chart"

export default function SessionDetail({
  session,
  players,
  momentTypes,
  handCounts,
  setError
}: {
  session: SessionDetail
  players: Player[]
  momentTypes: MomentType[],
  handCounts: PlayerHandCount[],
  setError: Dispatch<SetStateAction<string | null>>
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const [newPlayerId, setNewPlayerId] = useState<number | "">("")
  const [newAmount, setNewAmount] = useState("")

  const [showAddPlayer, setShowAddPlayer] = useState(false)
  const [newName, setNewName] = useState("")
  const [newNick, setNewNick] = useState("")
  const [addingPlayer, setAddingPlayer] = useState(false)

  const [editingBuyIns, setEditingBuyIns] = useState<Record<number, string>>({})
  const [editingCashOuts, setEditingCashOuts] = useState<Record<number, string>>({})

  // Moments state
  const [showAddMomentType, setShowAddMomentType] = useState(false)
  const [newTypeName, setNewTypeName] = useState("")
  const [newTypeEmoji, setNewTypeEmoji] = useState("")
  const [newTypeDescription, setNewTypeDescription] = useState("")
  const [addingMomentType, setAddingMomentType] = useState(false)

  const totals = useMemo(() => {
    const totalPot = session.buy_ins.reduce((s, b) => s + b.amount, 0)
    const totalCash = session.results.reduce((s, r) => s + r.cash_out, 0)
    const buyInByPlayer = new Map<number, number>()
    for (const b of session.buy_ins) {
      buyInByPlayer.set(b.player_id, (buyInByPlayer.get(b.player_id) ?? 0) + b.amount)
    }
    const playerResults = session.results.map((r) => ({
      ...r,
      buy_in: buyInByPlayer.get(r.player_id) ?? 0,
      net: r.cash_out - (buyInByPlayer.get(r.player_id) ?? 0),
    }))
    return {
      totalPot,
      totalCash,
      balanced: Math.abs(totalPot - totalCash) < 0.005,
      playerResults: playerResults.sort((a, b) => b.net - a.net),
    }
  }, [session])

  const momentCounters = useMemo(() => {
    const momentsByType = new Map<number, MomentRow[]>()
    for (const m of session.moments) {
      if (!m.moment_type_id) continue
      const list = momentsByType.get(m.moment_type_id) ?? []
      list.push(m)
      momentsByType.set(m.moment_type_id, list)
    }

    const typeMap = new Map<number, MomentType>()
    for (const mt of momentTypes) {
      typeMap.set(mt.id, mt)
    }
    for (const m of session.moments) {
      if (m.moment_type_id && m.moment_type && !typeMap.has(m.moment_type_id)) {
        typeMap.set(m.moment_type_id, m.moment_type)
      }
    }

    return Array.from(typeMap.values())
      .map((mt) => {
        const moments = momentsByType.get(mt.id) ?? []
        return {
          momentType: mt,
          count: moments.length,
          moments,
        }
      })
      .sort((a, b) => {
        if (a.count !== b.count) return b.count - a.count
        return a.momentType.name.localeCompare(b.momentType.name)
      })
  }, [momentTypes, session.moments])

  const settlement = useMemo(() => {
    const balances = totals.playerResults.map(p => {
      return {
        playerId: p.player_id,
        playerName: p.name,
        net: p.net
      }
    })
    return settleUp(balances)
  }, [totals.playerResults])

  function handleAddBuyIn() {
    if (!newPlayerId || !newAmount) return
    const amount = Number.parseFloat(newAmount)
    if (amount <= 0) return

    setError(null)
    startTransition(async () => {
      try {
        await postBuyIn(session.id, newPlayerId, amount)
        setNewPlayerId("")
        setNewAmount("")
        router.refresh()
      } catch (e) {
        setError(e.message)
      }
    })
  }

  async function handleAddPlayer() {
    if (!newName.trim()) return
    setAddingPlayer(true)

    try {
      const res = await postPlayer(newName, newNick || null)
      if (res.player) {
        setNewPlayerId(res.player.id)
      }
      setNewName("")
      setNewNick("")
      setShowAddPlayer(false)
      router.refresh()
    } catch (e) {
      setError(e.message)
    }
    setAddingPlayer(false)
  }

  function handleUpdateBuyIn(buyInId: number, value: string) {
    const amount = Number.parseFloat(value)
    if (amount <= 0) return

    setError(null)
    startTransition(async () => {
      try {
        await putBuyIn(session.id, buyInId, amount)
        setEditingBuyIns((prev) => {
          const next = { ...prev }
          delete next[buyInId]
          return next
        })
        router.refresh()
      } catch (e) {
        setError(e.message)
      }
    })
  }

  function handleDeleteBuyIn(buyInId: number) {
    setError(null)
    startTransition(async () => {
      try {
        await deleteBuyIn(session.id, buyInId)
        router.refresh()
      } catch (e) {
        setError(e.message)
      }
    })
  }

  function handleUpdateCashOut(playerId: number, value: string) {
    const cashOut = Number.parseFloat(value) || 0

    setError(null)
    startTransition(async () => {
      try {
        await putSessionCashOut(session.id, playerId, cashOut)
        setEditingCashOuts((prev) => {
          const next = { ...prev }
          delete next[playerId]
          return next
        })
        router.refresh()
      } catch (e) {
        setError(e.message)
      }
    })
  }

  function handleLockedSession() {
    if (session.locked && !confirm("Unlock this session?")) return
    if (!session.locked && !confirm("Lock this session?")) return

    setError(null)
    startTransition(async () => {
      try {
        await patchSessionLock(session.id, !session.locked)
        router.refresh()
      } catch (e) {
        setError(e.message)
      }
    })
  }

  function handleDeleteSession() {
    if (!confirm("Delete this session? This cannot be undone.")) return
    setError(null)
    startTransition(async () => {
      try {
        await deleteSession(session.id)
        router.push("/calendar")
      } catch (e) {
        setError(e.message)
      }
    })
  }

  async function handleCreateMomentType() {
    if (!newTypeName.trim()) return
    setAddingMomentType(true)
    setError(null)

    try {
      await postMomentType(
        newTypeName.trim(),
        newTypeEmoji.trim() || null,
        newTypeDescription.trim() || null
      )
      setNewTypeName("")
      setNewTypeEmoji("")
      setNewTypeDescription("")
      setShowAddMomentType(false)
      router.refresh()
    } catch (e) {
      setError(e.message)
    }
    setAddingMomentType(false)
  }

  function handleIncrementMoment(momentTypeId: number) {
    setError(null)
    startTransition(async () => {
      try {
        await postMoment(session.id, momentTypeId, null)
        router.refresh()
      } catch (e) {
        setError(e.message)
      }
    })
  }

  return (
    <div className="space-y-8">
      <SessionMetaForm session={session} setError={setError} pending={pending} startTransition={startTransition} />

      {totals.playerResults.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 mb-4 text-sm font-semibold text-card-foreground"><User className="size-4" /> Player buy-ins</h2>
          <Accordion multiple className="space-y-2 border-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {totals.playerResults.map((p) => (
              <Card className="w-full py-2" key={p.player_id}>
                <CardContent>
                  <AccordionItem>
                    <AccordionTrigger className="flex items-center justify-between gap-2 text-sm w-full">
                      <span className="truncate text-foreground">
                        {p.name}
                        {p.nickname ? <span className="text-muted-foreground"> “{p.nickname}”</span> : null}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatMoney(p.buy_in)} in
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      <Table>
                        <TableBody>
                          {session.buy_ins.filter(b => b.player_id == p.player_id).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((r) => (
                            <TableRow key={r.id}>
                              <TableCell>{formatTime(r.created_at)}</TableCell>
                              <TableCell>{formatMoney(r.amount)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </AccordionContent>
                  </AccordionItem>
                </CardContent>
              </Card>
            ))}
          </Accordion>
        </section>
      )}

      {session.locked && handCounts.some((c) => c.count > 0) && (
        <SessionHandChart counts={handCounts} />
      )}

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-card-foreground">
              <Sparkles className="size-4 text-amber-500" /> Session Moments
            </h2>
            {session.moments.length > 0 && (
              <Badge variant="outline" className="text-xs">
                {session.moments.length} total
              </Badge>
            )}
          </div>
          {!session.locked && (
            <button
              onClick={() => setShowAddMomentType((v) => !v)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <Plus className="size-3.5" /> New type
            </button>
          )}
        </div>

        {showAddMomentType && (
          <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-border bg-background/80 p-3.5 shadow-xs">
            <p className="text-xs font-semibold text-foreground">Create New Moment Type</p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex w-16 flex-col gap-1">
                <span className="text-xs text-muted-foreground">Emoji</span>
                <input
                  value={newTypeEmoji}
                  onChange={(e) => setNewTypeEmoji(e.target.value)}
                  placeholder="🤔"
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-center text-sm text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                />
              </label>
              <label className="flex flex-1 flex-col gap-1 min-w-[180px]">
                <span className="text-xs text-muted-foreground">Name *</span>
                <input
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder='e.g. Dave - Looking to the Lord'
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Description (optional)</span>
              <input
                value={newTypeDescription}
                onChange={(e) => setNewTypeDescription(e.target.value)}
                placeholder="e.g. Always looking up at the ceiling when being raised"
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowAddMomentType(false)}
                className="h-8 rounded-md px-3 text-xs text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
              <Button
                onClick={handleCreateMomentType}
                disabled={addingMomentType || !newTypeName.trim()}
                size="sm"
                className="h-8"
              >
                {addingMomentType ? <Loader2 className="size-3.5 animate-spin" /> : "Save type"}
              </Button>
            </div>
          </div>
        )}

        {momentCounters.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No moment types created yet. Click &ldquo;New type&rdquo; above to create one!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {momentCounters.map(({ momentType, count }) => (
              <div
                key={momentType.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-sm transition-colors ${count > 0
                  ? "border-border/80 bg-background/80 shadow-xs"
                  : "border-border/40 bg-background/30 opacity-75"
                  }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-lg ${count > 0 ? "bg-amber-500/15" : "bg-muted"
                      }`}
                  >
                    {momentType.emoji || "✨"}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-foreground">
                      {momentType.name}
                    </h3>
                    {momentType.description && (
                      <p className="truncate text-xs text-muted-foreground">{momentType.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`flex h-8 min-w-[2.25rem] items-center justify-center rounded-lg px-2 text-sm font-bold tabular-nums ${count > 0
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      : "bg-secondary text-muted-foreground"
                      }`}
                  >
                    {count}
                  </span>
                  {!session.locked && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleIncrementMoment(momentType.id)}
                        disabled={pending}
                        className="flex size-7 items-center justify-center rounded-md border border-border bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                        title="Increment count"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {!session.locked && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 mb-4 text-sm font-semibold text-card-foreground"><WalletCards className="size-4 text-amber-200" /> Buy-in</h2>

          {session.buy_ins.length === 0 ? (
            <p className="mb-4 text-sm text-muted-foreground">No buy-ins yet. Add one below.</p>
          ) : (
            <ScrollArea className="h-96">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Player</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {session.buy_ins.map((b, i) => {
                    const isRebuy = session.buy_ins.slice(0, i).some((prev) => prev.player_id === b.player_id)
                    return (
                      <TableRow key={b.id}>
                        <TableCell>
                          <span className="text-sm text-foreground">
                            {b.name}
                            {b.nickname ? <span className="text-muted-foreground"> “{b.nickname}”</span> : null}
                            {isRebuy && (
                              <span className="ml-1.5 text-xs text-muted-foreground">(rebuy)</span>
                            )}
                          </span>
                        </TableCell>
                        <TableCell>
                          {
                            session.locked ? (
                              <p>${b.amount}</p>
                            ) : (
                              <NumberInput
                                value={editingBuyIns[b.id] ?? String(b.amount)}
                                onChange={(v) => setEditingBuyIns((prev) => ({ ...prev, [b.id]: v }))}
                                onBlur={() => {
                                  const val = editingBuyIns[b.id]
                                  if (val !== undefined && val !== String(b.amount)) {
                                    handleUpdateBuyIn(b.id, val)
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    const val = editingBuyIns[b.id] ?? String(b.amount)
                                    if (val !== String(b.amount)) handleUpdateBuyIn(b.id, val)
                                  }
                                }}
                                disabled={pending}
                              />
                            )
                          }
                        </TableCell>
                        {
                          !session.locked && (
                            <TableCell>
                              <button
                                onClick={() => handleDeleteBuyIn(b.id)}
                                disabled={pending}
                                className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive"
                                aria-label="Delete buy-in"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </TableCell>
                          )
                        }
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}

          {!session.locked && (
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Player</span>
                <select
                  value={newPlayerId}
                  onChange={(e) => setNewPlayerId(e.target.value ? Number(e.target.value) : "")}
                  className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                >
                  <option value="">Select player…</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.nickname ? ` "${p.nickname}"` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Amount</span>
                <NumberInput
                  value={newAmount}
                  onChange={setNewAmount}
                  placeholder="0"
                  wide
                  disabled={pending || session.locked}
                />
              </label>
              <Button
                onClick={handleAddBuyIn}
                disabled={pending || !newPlayerId || !newAmount}
                className="h-10 gap-1.5"
              >
                <Plus className="size-4" /> Add buy-in
              </Button>
              <button
                onClick={() => setShowAddPlayer((v) => !v)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                <UserPlus className="size-4" /> New player
              </button>
            </div>

          )}

          {showAddPlayer && (
            <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-border bg-background/50 p-3">
              <label className="flex flex-1 flex-col gap-1">
                <span className="text-xs text-muted-foreground">Name</span>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Full name"
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                />
              </label>
              <label className="flex flex-1 flex-col gap-1">
                <span className="text-xs text-muted-foreground">Nickname</span>
                <input
                  value={newNick}
                  onChange={(e) => setNewNick(e.target.value)}
                  placeholder="Optional"
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                />
              </label>
              <Button onClick={handleAddPlayer} disabled={addingPlayer || !newName.trim()} className="h-9">
                {addingPlayer ? <Loader2 className="size-4 animate-spin" /> : "Add"}
              </Button>
            </div>
          )}
        </section>
      )}

      {totals.playerResults.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 mb-4 text-sm font-semibold text-card-foreground"><DollarSign className="size-4 text-green-500" /> Results</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead>Buy-in</TableHead>
                <TableHead>Cash-out</TableHead>
                <TableHead>Net</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {totals.playerResults.map((p) => (
                <TableRow key={p.player_id}>
                  <TableCell>
                    <span className="text-sm text-foreground">
                      {p.name}
                      {p.nickname ? <span className="text-muted-foreground"> “{p.nickname}”</span> : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm tabular-nums text-muted-foreground">{formatMoney(p.buy_in)}</span>
                  </TableCell>
                  <TableCell>

                    {
                      session.locked ? (
                        <p>${p.cash_out}</p>
                      ) : (
                        <NumberInput
                          value={editingCashOuts[p.player_id] ?? String(p.cash_out)}
                          onChange={(v) => setEditingCashOuts((prev) => ({ ...prev, [p.player_id]: v }))}
                          onBlur={() => {
                            const val = editingCashOuts[p.player_id]
                            if (val !== undefined && val !== String(p.cash_out)) {
                              handleUpdateCashOut(p.player_id, val)
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              const val = editingCashOuts[p.player_id] ?? String(p.cash_out)
                              if (val !== String(p.cash_out)) handleUpdateCashOut(p.player_id, val)
                            }
                          }}
                          disabled={pending || session.locked}
                        />
                      )
                    }
                  </TableCell>
                  <TableCell>
                    <span
                      className="text-sm font-semibold tabular-nums"
                      style={{
                        color: p.net > 0 ? "var(--win)" : p.net < 0 ? "var(--loss)" : "var(--muted-foreground)",
                      }}
                    >
                      {p.net !== 0 ? formatSigned(p.net) : "—"}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="flex items-center gap-2 mb-4 text-sm font-semibold text-card-foreground"><HandCoins className="size-4 text-yellow-300" /> Settle up</h2>
        {!totals.balanced && (
          <p className="mb-3 text-xs text-muted-foreground">
            Books are off by {formatMoney(Math.abs(totals.totalPot - totals.totalCash))} — absorbed
            proportionally across the {totals.totalCash > totals.totalPot ? "winners" : "losers"} so
            nobody&apos;s ranking flips.
          </p>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {settlement.map((s) => (
              <TableRow key={`${s.from}-${s.to}`}>
                <TableCell>{s.from}</TableCell>
                <TableCell>{s.to}</TableCell>
                <TableCell>{s.amount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <div className="flex items-center justify-between rounded-lg bg-secondary/50 px-4 py-3 text-sm">
        <span className="text-muted-foreground">
          Total pot{" "}
          <span className="font-semibold text-foreground tabular-nums">{formatMoney(totals.totalPot)}</span>
        </span>
        <span
          className="font-medium"
          style={{ color: totals.balanced ? "var(--win)" : "var(--gold)" }}
        >
          {totals.balanced
            ? "Balanced"
            : `Off by $${Math.abs(totals.totalPot - totals.totalCash).toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
        </span>
      </div>

      <footer className="flex justify-end space-x-5">
        <Button
          onClick={handleLockedSession}
          disabled={pending}
          variant="secondary"
        >
          <Lock className="size-4" /> {session.locked ? "Unlock" : "Lock"} session
        </Button>
        <Button
          onClick={handleDeleteSession}
          disabled={pending}
          variant="destructive"
        >
          <Trash2 className="size-4" /> Delete session
        </Button>
      </footer>
    </div>
  )
}

