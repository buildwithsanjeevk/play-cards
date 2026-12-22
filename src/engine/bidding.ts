import type { Card } from './cards'

export function estimateBotBid(hand: readonly Card[]): number {
  const spadeCount = hand.filter((card) => card.suit === 'spades').length
  let estimate = 0

  for (const card of hand) {
    if (card.suit === 'spades') {
      if (card.rank === 14) estimate += 1.2
      else if (card.rank === 13) estimate += 0.95
      else if (card.rank === 12) estimate += 0.7
      else if (card.rank === 11 && spadeCount >= 4) estimate += 0.5
      else if (card.rank >= 10 && spadeCount >= 5) estimate += 0.25
      continue
    }

    if (card.rank === 14) estimate += 1
    else if (card.rank === 13 && hand.some(
      (other) => other.suit === card.suit && other.rank === 14,
    )) {
      estimate += 0.35
    }
  }

  return Math.max(1, Math.min(13, Math.round(estimate)))
}
