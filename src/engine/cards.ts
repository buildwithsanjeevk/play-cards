export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'] as const
export const RANKS = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
] as const

export type Suit = (typeof SUITS)[number]
export type Rank = (typeof RANKS)[number]

export interface Card {
  suit: Suit
  rank: Rank
}

export type Hands = [Card[], Card[], Card[], Card[]]

export function createDeck(): Card[] {
  return SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({ suit, rank })),
  )
}

export function shuffleDeck(
  cards: readonly Card[],
  random: () => number = Math.random,
): Card[] {
  const shuffled = [...cards]

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const value = random()
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Random source must return a value in [0, 1).')
    }

    const swapIndex = Math.floor(value * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ]
  }

  return shuffled
}

export function dealCards(deck: readonly Card[]): Hands {
  if (deck.length !== 52) {
    throw new RangeError('A Call Break deck must contain exactly 52 cards.')
  }

  const hands: Hands = [[], [], [], []]
  deck.forEach((card, index) => {
    hands[index % hands.length].push(card)
  })

  return hands
}
