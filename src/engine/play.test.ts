import { describe, expect, it } from 'vitest'
import { createDeck, type Card } from './cards'
import {
  createRound,
  getLegalCards,
  getTrickWinner,
} from './play'

const card = (suit: Card['suit'], rank: Card['rank']): Card => ({ suit, rank })

describe('Call Break play rules', () => {
  it('must overtake the highest led-suit card when possible', () => {
    const trick = [{ playerIndex: 1, card: card('clubs', 13) }]
    const hand = [card('clubs', 2), card('clubs', 14), card('hearts', 14)]

    expect(getLegalCards(hand, trick)).toEqual([card('clubs', 14)])
  })

  it('plays any card of the led suit if it cannot overtake', () => {
    const trick = [{ playerIndex: 1, card: card('clubs', 13) }]
    const hand = [card('clubs', 2), card('clubs', 10), card('hearts', 14)]

    expect(getLegalCards(hand, trick)).toEqual([card('clubs', 2), card('clubs', 10)])
  })

  it('must play a spade when void in the led suit, even if it cannot win', () => {
    const trick = [
      { playerIndex: 1, card: card('clubs', 13) },
      { playerIndex: 2, card: card('spades', 14) },
    ]
    const hand = [card('spades', 7), card('hearts', 14)]

    expect(getLegalCards(hand, trick)).toEqual([card('spades', 7)])
  })

  it('allows any discard when void and holding no spades', () => {
    const trick = [
      { playerIndex: 1, card: card('clubs', 13) },
      { playerIndex: 2, card: card('spades', 14) },
    ]
    const hand = [card('hearts', 14), card('diamonds', 8)]

    expect(getLegalCards(hand, trick)).toEqual(hand)
  })

  it('must play any spade when void and no trump has been played', () => {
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
