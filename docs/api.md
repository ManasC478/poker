# Poker API

**If you are an AI agent: read this file before calling any endpoint.** It is the
contract for the API. You do not need to read the route handler source code —
this document describes every endpoint, its response shape, and its error cases.
If an endpoint you need is missing, say so instead of guessing at a URL.

This document is also served live by the API itself at `GET /api/docs`
(`text/markdown`). If you already know the API base URL, fetch that instead of
the GitHub URL — the live copy always matches the deployed code.

## Base URL

- Production: `https://poker-nine-inky.vercel.app`
- Local dev: `http://localhost:3000`

All endpoints return JSON. There is currently **no authentication** on these
routes — reads and writes are public, so don't share the base URL beyond people
you trust until auth lands. (Auth will be required once API keys are added; this
document will be updated when that happens.)

CORS is enabled on all `/api/*` routes (`Access-Control-Allow-Origin: *`), so
the API can be called from browser JavaScript on any origin. Server-side
callers (curl, AI agents) are unaffected by CORS either way.

## Conventions

- IDs (`id`, `player_id`, `session_id`, `hand_id`) are numbers.
- Dates are `YYYY-MM-DD` strings (e.g. `"2026-09-27"`).
- Timestamps (`created_at`, `start_time`) are ISO strings.
- Money (`buy_in`, `cash_out`, `net`, `amount`, `amount_won`) is a plain number
  in dollars.
- A card is `{ "rank": "A", "suit": "spades" }`. Rank is one of
  `2–10, J, Q, K, A`; suit is one of `spades, hearts, diamonds, clubs`.
- A hand type (hand counter) is one of `high_card`, `pair`, `two_pair`,
  `three_of_a_kind`, `straight`, `flush`, `full_house`, `four_of_a_kind`,
  `straight_flush`, `royal_flush`.

## Endpoints

### `GET /api/docs`

This documentation, served live as `text/markdown`. Fetch this first if you
only know the base URL.

### `GET /api/players`

All players, ordered by name.

Response: array of
```json
{ "id": 1, "name": "Manas", "nickname": null, "description": "..." }
```
`nickname` and `description` may be `null`. `description` is the player's bio
from the `players.description` column. Use this to resolve a person's name to their
`player_id` before calling endpoints that need an id.

### `GET /api/players/{id}`

One player, same shape as above. Errors: `400 { "error": "Invalid player id" }`;
`404 { "error": "Player not found" }`.

### `GET /api/players/{id}/profile`

Profile data for one player: their bio plus Squad-only lifetime totals and a
per-session running net, oldest session first. Only sessions tagged `Squad`
count — the same rule as the leaderboard, so the graph and the leaderboard row
always agree.

Response:
```json
{
  "player": { "id": 1, "name": "Manas", "nickname": null, "description": "..." },
  "net": 230, "sessions": 18, "total_buy_in": 1800, "total_cash_out": 2030,
  "profitHistory": [
    { "session_id": 12, "date": "2026-09-27", "net": 150, "buy_in": 200, "cash_out": 350, "cumulative": 150 }
  ],
  "win_rate": 61.1, "avg_net": 12.78, "current_streak": { "kind": "W", "count": 3 },
  "longest_win_streak": 4,
  "best_night": { "session_id": 12, "date": "2026-09-27", "net": 150, "buy_in": 200, "cash_out": 350, "cumulative": 150 },
  "worst_night": { "session_id": 9, "date": "2026-09-05", "net": -80, "buy_in": 100, "cash_out": 20, "cumulative": -20 },
  "biggest_pot": { "amount": 150, "session_id": 12, "date": "2026-09-27", "card1": { "rank": "A", "suit": "spades" }, "card2": { "rank": "A", "suit": "hearts" }, "notes": "" },
  "total_squad_sessions": 20,
  "hand_counts": [ { "hand": "flush", "count": 3 }, { "hand": "pair", "count": 12 } ],
  "hand_counts_by_session": [
    { "session_id": 12, "date": "2026-09-27", "hand": "flush", "count": 1 }
  ]
}
```
`cumulative` is the running net across Squad sessions up to and including that
session. `win_rate` is the share of played Squad sessions ended in profit
(0–100); `avg_net` is the average net per played Squad session;
`current_streak` is `null` when there are no sessions or the last one broke
even. `best_night` / `worst_night` are the single best / worst Squad nights
(`null` when no sessions). `biggest_pot` is the biggest pot the player won
among hands recorded in the app (`null` when no winning hand is recorded —
unrecorded hands don't count). `total_squad_sessions` counts every Squad
session, played or not, so `sessions / total_squad_sessions` is attendance.
`hand_counts` is the player's hand-counter totals across Squad sessions,
grouped by hand type (all 10 types, strongest first, count 0 when never hit);
`hand_counts_by_session` is the same counts grouped by session + hand type,
newest session first. Both are Squad-only, like the rest of the profile.
Errors: `400 { "error": "Invalid player id" }`;
`404 { "error": "Player not found" }`.

### `GET /api/moments-types`

All moment types (e.g. bad beat, big bluff), ordered by name.

Response: array of
```json
{ "id": 1, "name": "Bad Beat", "emoji": "💀", "description": "...", "created_at": "..." }
```
`emoji` and `description` may be `null`.

### `GET /api/sessions`

All sessions, newest first. No pagination or filtering yet — the full list is
returned.

Response: array of
```json
{
  "id": 12,
  "date": "2026-09-27",
  "start_time": "2026-09-27T19:00:00",
  "location": "Manas's place",
  "notes": null,
  "locked": false,
  "total_pot": 600,
  "participants": [
    { "player_id": 1, "name": "Manas", "nickname": null, "buy_in": 200, "cash_out": 350, "net": 150 }
  ]
}
```
`start_time`, `location`, `notes` may be `null`. `net = cash_out - buy_in`.

### `POST /api/sessions`

Create a new session.

Request body (JSON):
```json
{
  "date": "2026-09-27",
  "start_time": "19:00:00",
  "location": "Manas's place",
  "notes": null
}
```
- `date` (required): `YYYY-MM-DD`.
- `start_time` (optional): `HH:MM:SS` 24-hour time (Postgres `time` column,
  e.g. `"19:00:00"`).
- `location`, `notes` (optional): default to `null` when omitted.

Response `201`: `{ "id": 13 }` — the new session's id. Fetch
`GET /api/sessions/{id}` for the full record.

Errors: `400 { "error": "Missing date" }` when `date` is absent; `500 { "error": "<message>" }` with the underlying failure reason.

### `GET /api/sessions/{id}`

Full detail for one session, including every buy-in, cash-out result, moment,
and tag.

Response:
```json
{
  "id": 12,
  "date": "2026-09-27",
  "start_time": "2026-09-27T19:00:00",
  "location": "Manas's place",
  "notes": null,
  "locked": false,
  "buy_ins": [
    { "id": 5, "player_id": 1, "name": "Manas", "nickname": null, "amount": 200, "created_at": "..." }
  ],
  "results": [
    { "player_id": 1, "name": "Manas", "nickname": null, "cash_out": 350 }
  ],
  "moments": [
    {
      "id": 3, "session_id": 12, "moment_type_id": 1, "note": "...", "created_at": "...",
      "moment_type": { "id": 1, "name": "Bad Beat", "emoji": "💀", "description": "...", "created_at": "..." }
    }
  ],
  "tags": ["Squad"]
}
```
Errors: `404 { "error": "Session not found" }` for an unknown id;
`500 { "error": "Internal server error" }` on failure.

### `GET /api/sessions/{id}/hands`

Hand history for one session, oldest first. Each hand carries the board
(`hand_cards`, grouped by `round`: `flop` / `turn` / `river`) and each involved
player's hole cards plus winner info.

Response: array of
```json
{
  "id": 44,
  "created_at": "...",
  "session_id": 12,
  "notes": "Vishal shoved the river",
  "hand_cards": [
    { "rank": "A", "suit": "spades", "round": "flop" }
  ],
  "players": [
    {
      "player_id": 1,
      "card1": { "rank": "A", "suit": "hearts" },
      "card2": { "rank": "K", "suit": "hearts" },
      "is_winner": true,
      "amount_won": 120
    }
  ]
}
```
Errors: `500 { "error": "Internal server error" }` on failure. (Unknown session
id returns an empty array, not a 404.)

### Hand counter

The hand counter tracks just the *type* of hand a player got (`pair`,
`flush`, …) — not the full hand. Entries are added from the session page
only. There is no update: add an entry, or delete one by id.

### `GET /api/player-hands`

Aggregated hand-counter counts. The grouping follows the filter. Every
response is a complete grid: all hand types are always present, with
`count: 0` where no entries exist — no gap-filling needed client-side.

- `?session_id={id}` — that session's counts, grouped by player + hand type:
  every player in the session × every hand type.
- `?player_id={id}&group=hand` — that player's counts across **all**
  sessions (Squad or not), grouped by hand type only, strongest first.
- `?player_id={id}&group=session` — that player's counts grouped by
  session + hand type, newest session first: every session the player
  played × every hand type.

With `player_id`, `group` is required — there is no default grouping.

Responses:
```json
// ?session_id=12 — grouped by player + hand type; ids are the entry ids
// in the group, oldest first (delete the last to decrement).
[
  { "player_id": 1, "name": "Manas", "nickname": null, "hand": "flush", "count": 2, "ids": [41, 57] }
]

// ?player_id=1&group=hand — grouped by hand type
[ { "hand": "flush", "count": 3 }, { "hand": "pair", "count": 12 } ]

// ?player_id=1&group=session — grouped by session + hand type
[ { "session_id": 12, "date": "2026-09-27", "hand": "flush", "count": 1 } ]
```
Errors: `400 { "error": "..." }` when neither `session_id` nor `player_id`
is given, an id is not a number, or `group` is missing or neither `hand`
nor `session`.

### `GET /api/sessions/{id}/player-hands`

One session's hand-counter counts, grouped by player + hand type — the same
response as `GET /api/player-hands?session_id={id}`.

Errors: `400 { "error": "Invalid session id" }` for a non-numeric id.

### `POST /api/sessions/{id}/player-hands`

Add one hand-counter entry to a session.

Request body (JSON):
```json
{ "player_id": 1, "hand": "flush" }
```
- `player_id` (required): who got the hand.
- `hand` (required): a hand type (see Conventions).

Response `201`: `{ "id": 58 }` — the new entry's id (use it to delete).

Errors: `400 { "error": "..." }` for an invalid session id, missing/invalid
`player_id`, or an unknown hand type; `500 { "error": "<message>" }` with the
underlying failure reason (e.g. unknown session or player id).

### `DELETE /api/player-hands/{id}`

Delete one hand-counter entry by its id.

Response `204`: no body.

Errors: `400 { "error": "Invalid entry id" }` for a non-numeric id;
`404 { "error": "Hand entry not found" }` for an unknown id.

### `GET /api/leaderboard`

Standings sorted by net descending. **Only sessions tagged `Squad`
count** — this is the crew's official leaderboard, not every session ever played.
Pass `?year=2026` to restrict to sessions whose `date` falls in that calendar
year; omit it for all-time.

Response:
```json
{
  "sessions": 18,
  "biggestPot": 900,
  "entries": [
    {
      "player_id": 1, "name": "Manas", "nickname": null,
      "net": 230, "sessions": 18, "total_buy_in": 1800, "total_cash_out": 2030
    }
  ]
}
```

## Worked examples

```bash
# Who is leading the leaderboard?
curl https://poker-nine-inky.vercel.app/api/leaderboard

# Full detail (buy-ins, results, moments) for session 12
curl https://poker-nine-inky.vercel.app/api/sessions/12

# Every hand played in session 12
curl https://poker-nine-inky.vercel.app/api/sessions/12/hands

# Resolve "Vishal" to a player_id
curl https://poker-nine-inky.vercel.app/api/players

# Create a new session for today at 7pm
curl -X POST https://poker-nine-inky.vercel.app/api/sessions \
  -H "Content-Type: application/json" \
  -d '{"date":"2026-09-27","start_time":"19:00:00","location":"Test game"}'

# Hand-counter counts for session 12, grouped by player + hand type
curl "https://poker-nine-inky.vercel.app/api/player-hands?session_id=12"

# Player 1's lifetime hand-type counts, and the per-session breakdown
curl "https://poker-nine-inky.vercel.app/api/player-hands?player_id=1&group=hand"
curl "https://poker-nine-inky.vercel.app/api/player-hands?player_id=1&group=session"

# Log a flush for player 1 in session 12, then delete entry 58
curl -X POST https://poker-nine-inky.vercel.app/api/sessions/12/player-hands \
  -H "Content-Type: application/json" \
  -d '{"player_id":1,"hand":"flush"}'
curl -X DELETE https://poker-nine-inky.vercel.app/api/player-hands/58
```
