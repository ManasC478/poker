/**
 * Poker Wrapped 2026 — per-player year-end recaps hosted on Cloudflare R2.
 *
 * Files live at `player/{player_id}/wrapped/{year}/index.html` (+ `song.mp3`)
 * in the `poker` bucket — R2 is the source of truth, nothing is stored in
 * this repo. `/wrapped/{playerId}` pulls the HTML from R2 at request time.
 * Add an entry here once a player's Wrapped is uploaded; leave
 * `ready: false` for players whose Wrapped is still in the works.
 */

const WRAPPED_BASE_URL =
  "https://pub-ed3b9892c58b4286ba41a7947ca84535.r2.dev"

export type WrappedEntry = {
  playerId: number
  name: string
  nickname: string
  archetype: string
  anthem: string
  artist: string
  /** Season net in dollars; negative = donated. */
  net: number
  /** Leaderboard rank for the season. */
  rank: number
  /** Tailwind gradient classes matching the Wrapped's palette. */
  gradient: string
  ready: boolean
}

export const WRAPPED_YEAR = 2026

export const WRAPPED_ENTRIES: WrappedEntry[] = [
  {
    playerId: 2,
    name: "Manas",
    nickname: "Chogster",
    archetype: "The House",
    anthem: "Broke Boys",
    artist: "Drake",
    net: 844.05,
    rank: 1,
    gradient: "from-pink-900 to-pink-500",
    ready: true,
  },
  {
    playerId: 8,
    name: "Vishal",
    nickname: "Vishal",
    archetype: "Coming soon",
    anthem: "TBD",
    artist: "",
    net: 291.0,
    rank: 2,
    gradient: "from-zinc-800 to-zinc-600",
    ready: false,
  },
  {
    playerId: 12,
    name: "Justin",
    nickname: "Trickyjustin",
    archetype: "The Sniper",
    anthem: "Stacks from All Sides",
    artist: "Skai Isyourgod",
    net: 231.87,
    rank: 3,
    gradient: "from-red-950 to-red-600",
    ready: true,
  },
  {
    playerId: 9,
    name: "Sawyer",
    nickname: "soysaucewaso",
    archetype: "The Poker Face",
    anthem: "Poker Face",
    artist: "Lady Gaga",
    net: 159.9,
    rank: 4,
    gradient: "from-blue-950 to-blue-600",
    ready: true,
  },
  {
    playerId: 3,
    name: "Mihir",
    nickname: "Bork",
    archetype: "The Fiend",
    anthem: "FE!N",
    artist: "Travis Scott",
    net: -53.32,
    rank: 9,
    gradient: "from-fuchsia-950 to-fuchsia-600",
    ready: true,
  },
  {
    playerId: 6,
    name: "Rajiv",
    nickname: "Rooldacool",
    archetype: "The Thinker",
    anthem: "Pray for Me",
    artist: "Kendrick Lamar & The Weeknd",
    net: -89.55,
    rank: 10,
    gradient: "from-purple-950 to-purple-600",
    ready: true,
  },
  {
    playerId: 4,
    name: "Atharva",
    nickname: "Big Berde",
    archetype: "The All-In Merchant",
    anthem: "Turn Down for What",
    artist: "DJ Snake & Lil Jon",
    net: -289.7,
    rank: 11,
    gradient: "from-orange-950 to-orange-500",
    ready: true,
  },
  {
    playerId: 5,
    name: "Ishaan",
    nickname: "The King",
    archetype: "The King",
    anthem: "Hot",
    artist: "Young Thug ft. Gunna",
    net: -1121.5,
    rank: 12,
    gradient: "from-green-950 to-green-600",
    ready: true,
  },
]

export function wrappedUrl(entry: WrappedEntry): string {
  return `${WRAPPED_BASE_URL}/player/${entry.playerId}/wrapped/${WRAPPED_YEAR}/index.html`
}

export function wrappedSongUrl(entry: WrappedEntry): string {
  return `${WRAPPED_BASE_URL}/player/${entry.playerId}/wrapped/${WRAPPED_YEAR}/song.mp3`
}
