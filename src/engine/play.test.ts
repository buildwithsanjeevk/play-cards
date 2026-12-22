import { describe, expect, it } from 'vitest'
import { createDeck } from './cards'
import {
  createGame,
  getLegalCards,
  getTrickWinner,
  playHumanCard,
} from './play'

describe('Call Break play rules', () => {
  it('requires players to follow suit when they can', () => {
    const state = createGame(createDeck())
    state.currentTrick = [
      { playerIndex: 3, card: { suit: 'clubs', rank: 2 } },
    ]
    state.turn = 0

    const legalCards = getLegalCards(state.hands[0], 'clubs')
    const offSuitCard = state.hands[0].find((card) => card.suit !== 'clubs')

    expect(legalCards.every((card) => card.suit === 'clubs')).toBe(true)
    expect(offSuitCard).toBeDefined()
    expect(() => playHumanCard(state, offSuitCard!)).toThrow(/follow the suit/)
  })

  it('uses the highest spade as trump winner', () => {
    const winner = getTrickWinner([
      { playerIndex: 0, card: { suit: 'hearts', rank: 14 } },
      { playerIndex: 1, card: { suit: 'spades', rank: 7 } },
      { playerIndex: 2, card: { suit: 'spades', rank: 12 } },
      { playerIndex: 3, card: { suit: 'hearts', rank: 2 } },
    ])

    expect(winner).toBe(2)
  })

  it('automatically plays bots through the rest of the trick', () => {
    const initial = createGame(createDeck())
    const next = playHumanCard(initial, initial.hands[0][0])

    expect(initial.hands[0]).toHaveLength(13)
    expect(next.hands[0]).toHaveLength(12)
    expect(
      next.hands.reduce((total, hand) => total + hand.length, 0) +
        next.currentTrick.length +
        (next.lastTrick?.length ?? 0),
    ).toBe(52)
    expect(next.tricksWon.reduce((total, tricks) => total + tricks, 0)).toBe(1)
  })

  it('completes all thirteen tricks without losing cards', () => {
    let game = createGame(createDeck())

    while (!game.roundComplete) {
      const legalCard = getLegalCards(
        game.hands[0],
        game.currentTrick[0]?.card.suit,
      )[0]
      game = playHumanCard(game, legalCard)
    }

    expect(game.hands.flat()).toHaveLength(0)
    expect(game.tricksWon.reduce((total, tricks) => total + tricks, 0)).toBe(13)
  })
})
