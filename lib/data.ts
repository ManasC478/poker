import { createClient } from "@/lib/supabase/server"
import { createPublicClient } from "@/lib/supabase/public"
import { unstable_cache } from "next/cache"
import { STANDINGS_TAG } from "@/lib/cache-tags"

/** Either Supabase client flavor; cached reads pass the cookie-free one. */
type Db = Awaited<ReturnType<typeof createClient>> | ReturnType<typeof createPublicClient>
import type { Player, PlayerProfile, ProfitPoint, Session, SessionDetail, LeaderboardEntry, MomentType, MomentRow, FilterCondition, Hand, Streak, BiggestPot, HandType, PlayerHandCount, HandTypeCount, SessionHandTypeCount } from "@/lib/types"
import { hasTagQueryFn } from "./db/filter/query"
import { sessionYearBuilder } from "./db/filter/builder"
import { HAND_TYPES, handStrength } from "@/lib/hand-types"

/**
 * Players, including the `description` bio column when it exists.
 * If the column hasn't been added to the `players` table yet, Supabase
 * errors on the select — fall back to the columns that do exist instead
 * of failing the whole page.
 */
export async function getPlayers(): Promise<Player[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("players").select("id, name, nickname, description").order("name")
  if (!error) return (data ?? []).map((p) => ({ ...p, description: p.description ?? null }))

  console.log("getPlayers with description error, retrying without it:", error.message)
  const retry = await supabase.from("players").select("id, name, nickname").order("name")
  if (retry.error) {
    console.log("getPlayers error:", retry.error.message)
    return []
  }
  return (retry.data ?? []).map((p) => ({ ...p, description: null }))
}

/** One player by id, with the `description` bio when the column exists. */
export async function getPlayer(id: number, db?: Db): Promise<Player | null> {
  const supabase = db ?? (await createClient())
  const { data, error } = await supabase
    .from("players")
    .select("id, name, nickname, description")
    .eq("id", id)
    .maybeSingle()
  if (!error) return data ? { ...data, description: data.description ?? null } : null

  console.log("getPlayer with description error, retrying without it:", error.message)
  const retry = await supabase.from("players").select("id, name, nickname").eq("id", id).maybeSingle()
  if (retry.error || !retry.data) return null
  return { ...retry.data, description: null }
}

/**
 * Profile data for one player: their bio plus Squad-only lifetime totals
 * and a per-session running net, oldest session first. Squad-only, same
 * rule as the leaderboard (`getLeaderboard`): only sessions tagged `Squad`
 * count, so the graph and the leaderboard row always agree.
 */
async function getPlayerProfileUncached(id: number, db: Db): Promise<PlayerProfile | null> {
  const player = await getPlayer(id, db)
  if (!player) return null

  const tagCondition: FilterCondition<string[], Set<number>> = {
    field: 'tags',
    type: 'query',
    value: ['Squad'],
    query: hasTagQueryFn
  }
  const sessions = await getSessions([tagCondition], db)

  const played = sessions
    .filter((s) => s.participants.some((p) => p.player_id === id))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)

  let running = 0
  const profitHistory: ProfitPoint[] = played.map((s) => {
    const p = s.participants.find((x) => x.player_id === id)!
    running += p.net
    return {
      session_id: s.id,
      date: s.date,
      net: p.net,
      buy_in: p.buy_in,
      cash_out: p.cash_out,
      cumulative: running,
    }
  })

  const wins = profitHistory.filter((p) => p.net > 0).length
  const winRate = profitHistory.length === 0 ? 0 : (wins / profitHistory.length) * 100
  const avgNet = profitHistory.length === 0 ? 0 : running / profitHistory.length

  // Current streak: walk back from the most recent session; a break-even
  // night ends any streak.
  let currentStreak: Streak | null = null
  for (let i = profitHistory.length - 1; i >= 0; i--) {
    const net = profitHistory[i].net
    if (net === 0) break
    const kind = net > 0 ? "W" : "L"
    if (!currentStreak) currentStreak = { kind, count: 1 }
    else if (currentStreak.kind === kind) currentStreak.count += 1
    else break
  }

  let longestWinStreak = 0
  let run = 0
  for (const p of profitHistory) {
    run = p.net > 0 ? run + 1 : 0
    longestWinStreak = Math.max(longestWinStreak, run)
  }

  const bestNight = profitHistory.length === 0
    ? null
    : profitHistory.reduce((a, b) => (b.net > a.net ? b : a))
  const worstNight = profitHistory.length === 0
    ? null
    : profitHistory.reduce((a, b) => (b.net < a.net ? b : a))

  // Biggest recorded pot the player won, across the Squad sessions they played.
  // Only hands recorded in the app count; unrecorded hands are invisible here.
  // One query: this used to loop getHands() over every played session
  // sequentially (~80 round trips, ~8s in prod).
  let biggestPot: BiggestPot | null = null
  if (played.length > 0) {
    const { data: topHand } = await db
      .from("hand_players")
      .select("amount_won, card_1_rank, card_1_suit, card_2_rank, card_2_suit, hands!inner(session_id, notes, sessions!inner(date))")
      .eq("player_id", id)
      .eq("is_winner", true)
      .in("hands.session_id", played.map((s) => s.id))
      .order("amount_won", { ascending: false })
      .limit(1)
      .maybeSingle()
    if (topHand) {
      const hand = topHand.hands as any
      biggestPot = {
        amount: Number(topHand.amount_won),
        session_id: hand.session_id,
        date: hand.sessions.date,
        card1: { rank: topHand.card_1_rank, suit: topHand.card_1_suit },
        card2: { rank: topHand.card_2_rank, suit: topHand.card_2_suit },
        notes: hand.notes,
      }
    }
  }

  // Hand-counter counts, Squad sessions only — same rule as the rest of
  // the profile, so the numbers never disagree with the leaderboard.
  const squadSessionIds = sessions.map((s) => s.id)
  const [handCounts, handCountsBySession] = await Promise.all([
    getPlayerHandTypeCounts(id, squadSessionIds, db),
    getPlayerSessionHandCounts(id, squadSessionIds, db),
  ])

  return {
    player,
    net: running,
    sessions: profitHistory.length,
    total_buy_in: profitHistory.reduce((sum, p) => sum + p.buy_in, 0),
    total_cash_out: profitHistory.reduce((sum, p) => sum + p.cash_out, 0),
    profitHistory,
    win_rate: winRate,
    avg_net: avgNet,
    current_streak: currentStreak,
    longest_win_streak: longestWinStreak,
    best_night: bestNight,
    worst_night: worstNight,
    biggest_pot: biggestPot,
    total_squad_sessions: sessions.length,
    hand_counts: handCounts,
    hand_counts_by_session: handCountsBySession,
  }
}

/**
 * Cached profile (server-side, shared across viewers). Standings only
 * move when a session locks, so this is invalidated by STANDINGS_TAG on
 * lock/unlock and rare locked-session edits — not on live-game mutations.
 */
export function getPlayerProfile(id: number): Promise<PlayerProfile | null> {
  return unstable_cache(
    () => getPlayerProfileUncached(id, createPublicClient()),
    ["player-profile", String(id)],
    { tags: [STANDINGS_TAG] }
  )()
}

export async function getMomentTypes(): Promise<MomentType[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("moment_types").select("id, name, emoji, description, created_at").order("name")
  if (error) {
    console.log("getMomentTypes error:", error.message)
    return []
  }
  return data ?? []
}


export async function getSessions(conditions: FilterCondition<any, Set<number>>[] = [], db?: Db): Promise<Session[]> {
  const supabase = db ?? (await createClient())

  let finalList: number[] | null = null;
  if (conditions.length > 0) {
    const builderConds = conditions.filter(c => c.type === 'builder');
    const queryConds = conditions.filter(c => c.type === 'query');

    let builderSet: Set<number> | null = null;
    if (builderConds.length > 0) {
      let filterQuery = supabase.from("sessions").select("id");
      for (const cond of builderConds) {
        if (!cond.builder) continue;
        filterQuery = cond.builder(filterQuery, cond.value);
      }

      const { data: builderRows } = await filterQuery;
      builderSet = builderRows ? new Set(builderRows.map(r => r.id)) : new Set();
    }

    const queryResultSets = await Promise.all(queryConds.map(c => c.query(c.value, supabase)));

    if (builderSet !== null) {
      queryResultSets.push(builderSet);
    }
    let finalSet = queryResultSets[0];
    for (const set of queryResultSets.slice(1)) {
      finalSet = finalSet.intersection(set);
    }
    finalList = [...finalSet] as number[];
  }

  let sessionsQuery = supabase.from("sessions").select("id, date, start_time, location, notes, locked").order("date", { ascending: false });
  let buyInsQuery = supabase.from("buy_ins").select("session_id, player_id, amount");
  let resultsQuery = supabase.from("results").select("session_id, player_id, cash_out");
  const playersQuery = supabase.from("players").select("id, name, nickname");

  if (finalList !== null) {
    sessionsQuery = sessionsQuery.in('id', finalList);
    buyInsQuery = buyInsQuery.in('session_id', finalList);
    resultsQuery = resultsQuery.in('session_id', finalList);
  }

  const [{ data: sessions, error: sErr }, { data: buyIns }, { data: results }, { data: players }] = await Promise.all([
    sessionsQuery,
    buyInsQuery,
    resultsQuery,
    playersQuery,
  ]);

  if (sErr) {
    console.log("getSessions error:", sErr.message)
    return []
  }

  const playerMap = new Map((players ?? []).map((p) => [p.id, p]))

  return (sessions ?? []).map((s) => {
    const buyInMap = new Map<number, number>()
    for (const b of buyIns ?? []) {
      if (b.session_id === s.id) {
        buyInMap.set(b.player_id, (buyInMap.get(b.player_id) ?? 0) + Number(b.amount))
      }
    }
    const cashOutMap = new Map<number, number>()
    for (const r of results ?? []) {
      if (r.session_id === s.id) cashOutMap.set(r.player_id, Number(r.cash_out))
    }

    const playerIds = new Set<number>([...buyInMap.keys(), ...cashOutMap.keys()])
    const participants = [...playerIds].map((pid) => {
      const player = playerMap.get(pid)
      const buy_in = buyInMap.get(pid) ?? 0
      const cash_out = cashOutMap.get(pid) ?? 0
      return {
        player_id: pid,
        name: player?.name ?? "Unknown",
        nickname: player?.nickname ?? null,
        buy_in,
        cash_out,
        net: cash_out - buy_in,
      }
    })

    const total_pot = participants.reduce((sum, p) => sum + p.buy_in, 0)

    return {
      id: s.id,
      date: s.date,
      start_time: s.start_time,
      location: s.location,
      notes: s.notes,
      locked: s.locked,
      participants: participants.sort((a, b) => b.net - a.net),
      total_pot,
    }
  })
}

export async function getSessionDetail(id: number): Promise<SessionDetail | null> {
  const supabase = await createClient()

  const [
    { data: session, error: sErr },
    { data: buyIns },
    { data: resultRows },
    { data: players },
    { data: rawMoments },
    { data: rawTags }
  ] = await Promise.all([
    supabase.from("sessions").select("id, date, start_time, location, notes, locked").eq("id", id).single(),
    supabase.from("buy_ins").select("id, session_id, player_id, amount, created_at").eq("session_id", id).order("created_at"),
    supabase.from("results").select("session_id, player_id, cash_out").eq("session_id", id),
    supabase.from("players").select("id, name, nickname"),
    supabase
      .from("moments")
      .select("id, session_id, moment_type_id, note, created_at, moment_types(id, name, emoji, description, created_at)")
      .eq("session_id", id)
      .order("created_at"),
    supabase.from("session_tags").select("tag").eq("session_id", id),
  ])

  if (sErr || !session) return null

  const playerMap = new Map((players ?? []).map((p) => [p.id, p]))

  const buy_ins = (buyIns ?? []).map((b) => {
    const player = playerMap.get(b.player_id)
    return {
      id: b.id,
      player_id: b.player_id,
      name: player?.name ?? "Unknown",
      nickname: player?.nickname ?? null,
      amount: Number(b.amount),
      created_at: b.created_at,
    }
  })

  const buyInPlayerIds = new Set(buy_ins.map((b) => b.player_id))
  const results = [...buyInPlayerIds].map((pid) => {
    const player = playerMap.get(pid)
    const result = (resultRows ?? []).find((r) => r.player_id === pid)
    return {
      player_id: pid,
      name: player?.name ?? "Unknown",
      nickname: player?.nickname ?? null,
      cash_out: result ? Number(result.cash_out) : 0,
    }
  })

  const moments: MomentRow[] = (rawMoments ?? []).map((m: any) => ({
    id: m.id,
    session_id: m.session_id,
    moment_type_id: m.moment_type_id,
    moment_type: Array.isArray(m.moment_types) ? m.moment_types[0] : m.moment_types,
    note: m.note,
    created_at: m.created_at,
  }))

  const tags: string[] = (rawTags ?? []).map((t: { tag: any; }) => t.tag)

  return {
    id: session.id,
    date: session.date,
    start_time: session.start_time ?? null,
    location: session.location,
    notes: session.notes,
    locked: session.locked,
    buy_ins,
    results: results.sort((a, b) => a.name.localeCompare(b.name)),
    moments,
    tags
  }
}

async function getLeaderboardUncached(year: number | null, db: Db): Promise<{ sessions: number, biggestPot: number, entries: LeaderboardEntry[] }> {
  const conditions: FilterCondition<any, Set<number>>[] = [
    {
      field: 'tags',
      type: 'query',
      value: ['Squad'],
      query: hasTagQueryFn
    },
  ]
  if (year != null) {
    conditions.push({
      field: 'date',
      type: 'builder',
      value: year,
      builder: sessionYearBuilder,
    })
  }

  const sessions = await getSessions(conditions, db)
  const byPlayer = new Map<number, LeaderboardEntry>()

  for (const s of sessions) {
    for (const p of s.participants) {
      const cur = byPlayer.get(p.player_id) ?? {
        player_id: p.player_id,
        name: p.name,
        nickname: p.nickname,
        net: 0,
        sessions: 0,
        total_buy_in: 0,
        total_cash_out: 0,
      }
      cur.net += p.net
      cur.sessions += 1
      cur.total_buy_in += p.buy_in
      cur.total_cash_out += p.cash_out
      byPlayer.set(p.player_id, cur)
    }
  }

  return {
    sessions: sessions.length,
    biggestPot: sessions.reduce((max, s) => Math.max(max, s.total_pot), 0),
    entries: [...byPlayer.values()].sort((a, b) => b.net - a.net)
  }
}

/** Cached leaderboard; same invalidation policy as getPlayerProfile. */
export function getLeaderboard(year?: number | null) {
  return unstable_cache(
    () => getLeaderboardUncached(year ?? null, createPublicClient()),
    ["leaderboard", String(year ?? "all")],
    { tags: [STANDINGS_TAG] }
  )()
}

export async function getHands(sessionId: number): Promise<Hand[]> {
 const supabase = await createClient()

 const { data, error } = await supabase.from("hands").select("id, created_at, session_id, notes").eq("session_id", sessionId).order("created_at")
 if (error) {
   console.log("getHands error:", error.message)
   return []
 }

 const handIds = data.map(d => d.id)
 const { data: handCards, error: hcErr } = await supabase.from("hand_cards").select("hand_id, rank, suit, round").in("hand_id", handIds)
 if (hcErr) {
   console.log("getHands error:", hcErr.message)
   return []
 }
 const { data: handPlayers, error: hpErr } = await supabase.from("hand_players").select("hand_id, player_id, card_1_rank, card_1_suit, card_2_rank, card_2_suit, is_winner, amount_won").in("hand_id", handIds)
 if (hpErr) {
   console.log("getHands error:", hpErr.message)
   return []
 }

 const hands: Hand[] = data.map(d => {
   const cards = handCards.filter(c => c.hand_id === d.id).map(c => {
     return {
       rank: c.rank,
       suit: c.suit,
       round: c.round
     }
   })
   const players = handPlayers.filter(p => p.hand_id === d.id).map(p => {
     return {
       player_id: p.player_id,
       card1: {
         rank: p.card_1_rank,
         suit: p.card_1_suit
       },
       card2: {
         rank: p.card_2_rank,
         suit: p.card_2_suit
       },
       is_winner: p.is_winner,
       amount_won: p.amount_won
     }
   })
   return {
     id: d.id,
     created_at: d.created_at,
     session_id: d.session_id,
     notes: d.notes,
     hand_cards: cards,
     players: players
   }
 })

 return hands
}

/**
 * Hand-counter counts for one session, grouped by player + hand type.
 * The grid is complete: every player in the session × every hand type,
 * with count 0 where no entries exist — callers never fill gaps.
 * Aggregation happens here rather than in SQL — at home-game scale the
 * row count is tiny, and grouping in JS also yields the entry ids the
 * session page needs for its decrement (delete-latest) buttons.
 */
export async function getSessionHandCounts(sessionId: number): Promise<PlayerHandCount[]> {
  const supabase = await createClient()

  const [{ data: rows, error }, { data: buyIns }, { data: players }] = await Promise.all([
    supabase
      .from("player_hands")
      .select("id, player_id, hand")
      .eq("session_id", sessionId)
      .order("created_at"),
    supabase.from("buy_ins").select("player_id").eq("session_id", sessionId),
    supabase.from("players").select("id, name, nickname"),
  ])
  if (error) {
    console.log("getSessionHandCounts error:", error.message)
    return []
  }

  const playerMap = new Map((players ?? []).map((p) => [p.id, p]))
  // Everyone in the session: buy-in participants, plus anyone with
  // entries (in case an entry exists without a buy-in).
  const playerIds = new Set<number>([
    ...(buyIns ?? []).map((b) => b.player_id),
    ...(rows ?? []).map((r) => r.player_id),
  ])

  const idsByPlayerHand = new Map<string, number[]>()
  for (const row of rows ?? []) {
    const key = `${row.player_id}:${row.hand}`
    const ids = idsByPlayerHand.get(key) ?? []
    ids.push(row.id)
    idsByPlayerHand.set(key, ids)
  }

  const counts: PlayerHandCount[] = []
  for (const playerId of playerIds) {
    const player = playerMap.get(playerId)
    for (const hand of HAND_TYPES) {
      const ids = idsByPlayerHand.get(`${playerId}:${hand}`) ?? []
      counts.push({
        player_id: playerId,
        name: player?.name ?? "Unknown",
        nickname: player?.nickname ?? null,
        hand,
        count: ids.length,
        ids,
      })
    }
  }

  return counts.sort(
    (a, b) => a.name.localeCompare(b.name) || handStrength(b.hand) - handStrength(a.hand)
  )
}

/**
 * Hand-counter counts for one player, grouped by hand type only.
 * Always all 10 hand types, count 0 where no entries exist.
 * Pass `sessionIds` to restrict to those sessions (the profile page
 * passes Squad session ids); omit it for every session.
 */
export async function getPlayerHandTypeCounts(
  playerId: number,
  sessionIds?: number[],
  db?: Db
): Promise<HandTypeCount[]> {
  const supabase = db ?? (await createClient())

  let query = supabase.from("player_hands").select("hand").eq("player_id", playerId)
  if (sessionIds) query = query.in("session_id", sessionIds)
  const { data: rows, error } = await query
  if (error) {
    console.log("getPlayerHandTypeCounts error:", error.message)
    return []
  }

  const counts = new Map<HandType, number>(HAND_TYPES.map((hand) => [hand, 0]))
  for (const row of rows ?? []) {
    const hand = row.hand as HandType
    counts.set(hand, (counts.get(hand) ?? 0) + 1)
  }

  return [...counts.entries()]
    .map(([hand, count]) => ({ hand, count }))
    .sort((a, b) => handStrength(b.hand) - handStrength(a.hand))
}

/**
 * Hand-counter counts for one player, grouped by session + hand type,
 * newest session first. The grid is complete: every session the player
 * played × every hand type, count 0 where no entries exist.
 * Pass `sessionIds` to restrict to those sessions (the profile page
 * passes Squad session ids); omit it for every session.
 */
export async function getPlayerSessionHandCounts(
  playerId: number,
  sessionIds?: number[],
  db?: Db
): Promise<SessionHandTypeCount[]> {
  const supabase = db ?? (await createClient())

  let handsQuery = supabase.from("player_hands").select("session_id, hand").eq("player_id", playerId)
  if (sessionIds) handsQuery = handsQuery.in("session_id", sessionIds)

  const [{ data: rows, error }, { data: buyIns }] = await Promise.all([
    handsQuery,
    supabase.from("buy_ins").select("session_id").eq("player_id", playerId),
  ])
  if (error) {
    console.log("getPlayerSessionHandCounts error:", error.message)
    return []
  }

  // Sessions the player played (within sessionIds when given), plus any
  // session they have entries in.
  const scope = sessionIds ? new Set(sessionIds) : null
  const gridSessionIds = new Set<number>()
  for (const b of buyIns ?? []) {
    if (!scope || scope.has(b.session_id)) gridSessionIds.add(b.session_id)
  }
  for (const row of rows ?? []) gridSessionIds.add(row.session_id)
  if (gridSessionIds.size === 0) return []

  const { data: sessionRows } = await supabase
    .from("sessions")
    .select("id, date")
    .in("id", [...gridSessionIds])
  const dateBySession = new Map((sessionRows ?? []).map((s) => [s.id, s.date]))

  const countByKey = new Map<string, number>()
  for (const row of rows ?? []) {
    const key = `${row.session_id}:${row.hand}`
    countByKey.set(key, (countByKey.get(key) ?? 0) + 1)
  }

  const counts: SessionHandTypeCount[] = []
  for (const sessionId of gridSessionIds) {
    for (const hand of HAND_TYPES) {
      counts.push({
        session_id: sessionId,
        date: dateBySession.get(sessionId) ?? "",
        hand,
        count: countByKey.get(`${sessionId}:${hand}`) ?? 0,
      })
    }
  }

  return counts.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.session_id - a.session_id ||
      handStrength(b.hand) - handStrength(a.hand)
  )
}
