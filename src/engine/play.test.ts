import { describe, expect, it } from 'vitest'
import { createDeck, type Card } from './cards'
import {
  createRound,
  getLegalCards,
  getTrickWinner,
} from './play'

const card = (suit: Card['suit'], rank: Card['rank']): Card => ({ suit, rank })

describe('Call Break play rules', () => {
  it('follows the led suit without requiring an overtake', () => {
    const trick = [{ playerIndex: 1, card: card('clubs', 13) }]
    const hand = [card('clubs', 2), card('clubs', 14), card('hearts', 14)]

    expect(getLegalCards(hand, trick)).toEqual([card('clubs', 2), card('clubs', 14)])
  })

  it('must trump when void and a spade can beat the current highest spade', () => {
    const trick = [
      { playerIndex: 1, card: card('clubs', 13) },
      { playerIndex: 2, card: card('spades', 10) },
    ]
    const hand = [card('spades', 7), card('spades', 12), card('hearts', 14)]

    expect(getLegalCards(hand, trick)).toEqual([card('spades', 12)])
  })

  it('allows any discard when void and unable to overtrump', () => {
    const trick = [
      { playerIndex: 1, card: card('clubs', 13) },
      { playerIndex: 2, card: card('spades', 14) },
    ]
    const hand = [card('spades', 7), card('hearts', 14)]

    expect(getLegalCards(hand, trick)).toEqual(hand)
  })

  it('must trump with any spade when void and no trump has been played', () => {
    const trick = [{ playerIndex: 1, card: card('clubs', 13) }]
    const hand = [card('spades', 2), card('hearts', 14)]

    expect(getLegalCards(hand, trick)).toEqual([card('spades', 2)])
  })

  it('uses the highest spade as trump winner', () => {
    const winner = getTrickWinner([
      { playerIndex: 0, card: card('hearts', 14) },
      { playerIndex: 1, card: card('spades', 7) },
      { playerIndex: 2, card: card('spades', 12) },
      { playerIndex: 3, card: card('hearts', 2) },
    ])

    expect(winner).toBe(2)
  })

  it('uses the highest card of the led suit when no spade is played', () => {
    const winner = getTrickWinner([
      { playerIndex: 0, card: card('diamonds', 10) },
      { playerIndex: 1, card: card('diamonds', 14) },
      { playerIndex: 2, card: card('hearts', 14) },
      { playerIndex: 3, card: card('diamonds', 12) },
    ])

    expect(winner).toBe(1)
  })

  it('deals and starts a round with the player after the dealer', () => {
    const round = createRound(createDeck(), 2)

    expect(round.turn).toBe(2)
    expect(round.hands.map((hand) => hand.length)).toEqual([13, 13, 13, 13])
  })
})
