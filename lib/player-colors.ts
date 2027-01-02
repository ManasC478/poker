/**
 * Player colors, assigned by player_id so a player keeps the same color
 * across sessions and pages. 12 slots keep the current crew collision-free.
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

export function colorForPlayer(playerId: number): string {
  return PLAYER_COLORS[playerId % PLAYER_COLORS.length]
}
