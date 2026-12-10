import type { HandType } from "@/lib/types"

/**
 * Hand types for the hand counter, weakest to strongest — the same order
 * as the `hand_type` Postgres enum on the `player_hands` table.
 */
export const HAND_TYPES: HandType[] = [
  "high_card",
  "pair",
  "two_pair",
  "three_of_a_kind",
  "straight",
  "flush",
  "full_house",
  "four_of_a_kind",
  "straight_flush",
  "royal_flush",
]

export const HAND_TYPE_LABELS: Record<HandType, string> = {
  high_card: "High card",
  pair: "Pair",
  two_pair: "Two pair",
  three_of_a_kind: "Three of a kind",
  straight: "Straight",
  flush: "Flush",
  full_house: "Full house",
  four_of_a_kind: "Four of a kind",
  straight_flush: "Straight flush",
  royal_flush: "Royal flush",
}

export function isHandType(value: unknown): value is HandType {
  return typeof value === "string" && (HAND_TYPES as string[]).includes(value)
}

/** Sort key for display: stronger hands first. */
export function handStrength(hand: HandType): number {
  return HAND_TYPES.indexOf(hand)
}
