import { createClient } from "@/lib/supabase/server"
import type { Board, HandPlayer } from "@/lib/types"
import { isHandType } from "@/lib/hand-types"
import { revalidatePath, revalidateTag } from "next/cache"
import { STANDINGS_TAG } from "@/lib/cache-tags"

/**
 * Standings (leaderboard/profiles) are cached and only invalidated when
 * a session locks/unlocks or an already-locked session is edited.
 * Live-game mutations on unlocked sessions deliberately do not bust it.
 */
export function invalidateStandings() {
  revalidateTag(STANDINGS_TAG, { expire: 0 })
}

async function invalidateStandingsIfLocked(supabase: Awaited<ReturnType<typeof createClient>>, sessionId: number) {
  const { data } = await supabase.from("sessions").select("locked").eq("id", sessionId).maybeSingle()
  if (data?.locked) invalidateStandings()
}

function revalidateSession(sessionId: number) {
  revalidatePath("/")
  revalidatePath("/calendar")
  revalidatePath(`/sessions/${sessionId}`)
}

export async function createSession(input: {
  date: string
  location: string | null
  notes: string | null
  start_time: string | null
}) {
  const supabase = await createClient()
  if (!input.date) return { error: "Date is required" }

  const { data, error } = await supabase
    .from("sessions")
    .insert({ date: input.date, location: input.location, notes: input.notes, start_time: input.start_time })
    .select("id")
    .single()

  if (error) return { error: error.message }
  revalidatePath("/")
  revalidatePath("/calendar")
  return { id: data.id }
}

export async function updateSessionMeta(input: {
  id: number
  location: string | null
  notes: string | null
  start_time: string | null
}) {
  const supabase = await createClient()
  const payload: Record<string, any> = {
    location: input.location,
    notes: input.notes,
    start_time: input.start_time
  }

  const { error } = await supabase
    .from("sessions")
    .update(payload)
    .eq("id", input.id)

  if (error) return { error: error.message }
  revalidateSession(input.id)
  await invalidateStandingsIfLocked(supabase, input.id)
  return { ok: true }
}

export async function addBuyIn(sessionId: number, playerId: number, amount: number) {
  const supabase = await createClient()
  if (amount <= 0) return { error: "Amount must be greater than 0" }

  const { error } = await supabase
    .from("buy_ins")
    .insert({ session_id: sessionId, player_id: playerId, amount })

  if (error) return { error: error.message }

  const { data: existing } = await supabase
    .from("results")
    .select("player_id")
    .eq("session_id", sessionId)
    .eq("player_id", playerId)
    .maybeSingle()

  if (!existing) {
    await supabase.from("results").insert({ session_id: sessionId, player_id: playerId, cash_out: 0 })
  }

  revalidateSession(sessionId)
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { ok: true }
}

export async function updateBuyIn(buyInId: number, sessionId: number, amount: number) {
  const supabase = await createClient()
  if (amount <= 0) return { error: "Amount must be greater than 0" }

  const { error } = await supabase.from("buy_ins").update({ amount }).eq("id", buyInId)
  if (error) return { error: error.message }

  revalidateSession(sessionId)
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { ok: true }
}

export async function deleteBuyIn(buyInId: number, sessionId: number) {
  const supabase = await createClient()

  const { data: buyIn } = await supabase
    .from("buy_ins")
    .select("player_id")
    .eq("id", buyInId)
    .single()

  if (!buyIn) return { error: "Buy-in not found" }

  const { error } = await supabase.from("buy_ins").delete().eq("id", buyInId)
  if (error) return { error: error.message }

  const { count } = await supabase
    .from("buy_ins")
    .select("id", { count: "exact", head: true })
    .eq("session_id", sessionId)
    .eq("player_id", buyIn.player_id)

  if (count === 0) {
    await supabase
      .from("results")
      .delete()
      .eq("session_id", sessionId)
      .eq("player_id", buyIn.player_id)
  }

  revalidateSession(sessionId)
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { ok: true }
}

export async function updateCashOut(sessionId: number, playerId: number, cashOut: number) {
  const supabase = await createClient()

  const { error } = await supabase
    .from("results")
    .upsert({ session_id: sessionId, player_id: playerId, cash_out: cashOut })

  if (error) return { error: error.message }
  revalidateSession(sessionId)
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { ok: true }
}

export async function createPlayer(name: string, nickname: string | null) {
  const supabase = await createClient()
  const trimmed = name.trim()
  if (!trimmed) return { error: "Name is required" }

  const { data, error } = await supabase
    .from("players")
    .insert({ name: trimmed, nickname: nickname?.trim() || null })
    .select("id, name, nickname")
    .single()

  if (error) return { error: error.message }
  revalidatePath("/")
  revalidatePath("/calendar")
  invalidateStandings()
  return { player: data }
}

export async function createMomentType(
  name: string,
  emoji: string | null,
  description: string | null
) {
  const supabase = await createClient()
  const trimmed = name.trim()
  if (!trimmed) return { error: "Name is required" }

  const { data, error } = await supabase
    .from("moment_types")
    .insert({
      name: trimmed,
      emoji: emoji?.trim() || null,
      description: description?.trim() || null,
    })
    .select("id, name, emoji, description, created_at")
    .single()

  if (error) return { error: error.message }
  return { momentType: data }
}

export async function addMoment(sessionId: number, momentTypeId: number, note: string | null) {
  const supabase = await createClient()
  if (!momentTypeId) return { error: "Moment type is required" }

  const { error } = await supabase
    .from("moments")
    .insert({
      session_id: sessionId,
      moment_type_id: momentTypeId,
      note: note?.trim() || null,
    })

  if (error) return { error: error.message }
  revalidateSession(sessionId)
  return { ok: true }
}

export async function deleteMoment(momentId: number, sessionId: number) {
  const supabase = await createClient()
  const { error } = await supabase.from("moments").delete().eq("id", momentId)
  if (error) return { error: error.message }
  revalidateSession(sessionId)
  return { ok: true }
}

export async function addTag(tags: string[], sessionId: number) {
  const supabase = await createClient()
  const { error } = await supabase
    .from("session_tags")
    .insert(tags.map(t => ({ tag: t, session_id: sessionId })))

  if (error) return { error: error.message }
  revalidatePath("/")
  revalidatePath("/calendar")
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { ok: true }
}

export async function removeTag(tags: string[], sessionId: number) {
  const supabase = await createClient()
  const { error } = await supabase
    .from("session_tags")
    .delete()
    .in("tag", tags)
    .eq("session_id", sessionId)

  if (error) return { error: error.message }
  revalidatePath("/")
  revalidatePath("/calendar")
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { ok: true }
}

export async function createHand(sessionId: number, board: Board, players: HandPlayer[], notes: string) {
  const supabase = await createClient()
  const { data, error: handError } = await supabase.from("hands").insert({ session_id: sessionId, notes }).select("id").single()

  if (handError) return { error: handError.message }

  const handCards = []
  if (board.flop1) handCards.push({ hand_id: data.id, rank: board.flop1.rank, suit: board.flop1.suit, round: 'flop' })
  if (board.flop2) handCards.push({ hand_id: data.id, rank: board.flop2.rank, suit: board.flop2.suit, round: 'flop' })
  if (board.flop3) handCards.push({ hand_id: data.id, rank: board.flop3.rank, suit: board.flop3.suit, round: 'flop' })
  if (board.turn) handCards.push({ hand_id: data.id, rank: board.turn.rank, suit: board.turn.suit, round: 'turn' })
  if (board.river) handCards.push({ hand_id: data.id, rank: board.river.rank, suit: board.river.suit, round: 'river' })
  const { error: handCardsError } = await supabase.from("hand_cards").insert(handCards)
  if (handCardsError) return { error: handCardsError.message }

  const handPlayers = players.map(p => ({ hand_id: data.id, player_id: p.player_id, is_winner: p.is_winner, amount_won: p.amount_won, card_1_rank: p.card1.rank, card_1_suit: p.card1.suit, card_2_rank: p.card2.rank, card_2_suit: p.card2.suit }))
  const { error: handPlayersError } = await supabase.from("hand_players").insert(handPlayers)
  if (handPlayersError) return { error: handPlayersError.message }

  revalidateSession(sessionId)
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { ok: true }
}

export async function addPlayerHand(sessionId: number, playerId: number, hand: string) {
  const supabase = await createClient()
  if (!isHandType(hand)) return { error: `Invalid hand type: ${hand}` }

  const { data, error } = await supabase
    .from("player_hands")
    .insert({ session_id: sessionId, player_id: playerId, hand })
    .select("id")
    .single()

  if (error) return { error: error.message }
  revalidateSession(sessionId)
  revalidatePath(`/players/${playerId}`)
  await invalidateStandingsIfLocked(supabase, sessionId)
  return { id: data.id }
}

export async function deletePlayerHand(entryId: number) {
  const supabase = await createClient()

  const { data: entry } = await supabase
    .from("player_hands")
    .select("session_id, player_id")
    .eq("id", entryId)
    .single()

  if (!entry) return { error: "Hand entry not found" }

  const { error } = await supabase.from("player_hands").delete().eq("id", entryId)
  if (error) return { error: error.message }

  revalidateSession(entry.session_id)
  await invalidateStandingsIfLocked(supabase, entry.session_id)
  revalidatePath(`/players/${entry.player_id}`)
  return { ok: true }
}
