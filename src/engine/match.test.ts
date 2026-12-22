import { describe, expect, it } from 'vitest'
import { createDeck } from './cards'
import {
  continueMatch,
  createMatch,
  getMatchWinners,
  playHumanCard,
  submitHumanBid,
} from './match'
import { getLegalCards } from './play'
import { calculateRoundScores } from './scoring'

describe('Call Break bidding and match', () => {
  it('lets the human bid from 1 to 13, then lets bots bid automatically', () => {
    const opening = createMatch(createDeck())
    const playing = submitHumanBid(opening, 1)

    expect(opening.phase).toBe('bidding')
    expect(opening.bids[0]).toBeNull()
    expect(playing.phase).toBe('playing')
    expect(playing.bids.every((bid) => bid !== null)).toBe(true)
    expect(playing.turn).toBe(0)
    expect(() => submitHumanBid(opening, 0)).toThrow(RangeError)
    expect(() => submitHumanBid(opening, 14)).toThrow(RangeError)
  })

  it('scores bids, overtricks, and missed calls', () => {
    expect(
      calculateRoundScores([4, 3, 5, 1], [6, 3, 2, 1]),
    ).toEqual([4.2, 3, -5, 1])
  })

  it('plays thirteen tricks and records the round score', () => {
    let game = submitHumanBid(createMatch(createDeck()), 2)

    while (game.phase === 'playing') {
      const legalCard = getLegalCards(game.hands[0], game.currentTrick)[0]
      game = playHumanCard(game, legalCard)
    }

    expect(game.phase).toBe('roundComplete')
    expect(game.roundNumber).toBe(1)
    expect(game.history).toHaveLength(1)
    expect(game.tricksWon.reduce((total, tricks) => total + tricks, 0)).toBe(13)
    expect(game.totalScores).toEqual(game.roundScores)
  })

  it('runs 15 rounds, accumulates scores, and names the winner', () => {
    let game = createMatch(createDeck())

    while (game.phase !== 'matchComplete') {
      if (game.phase === 'bidding') {
        game = submitHumanBid(game, 1)
      } else if (game.phase === 'playing') {
        const legalCard = getLegalCards(game.hands[0], game.currentTrick)[0]
        game = playHumanCard(game, legalCard)
      } else {
        game = continueMatch(game, createDeck())
      }
    }

    expect(game.roundNumber).toBe(15)
    expect(game.history).toHaveLength(15)
    expect(game.totalScores).toEqual(
      game.history.reduce(
        (totals, result) =>
          totals.map(
            (total, playerIndex) =>
              Math.round((total + result.scores[playerIndex]) * 10) / 10,
          ),
        [0, 0, 0, 0],
      ),
    )
    expect(getMatchWinners(game).length).toBeGreaterThan(0)
  })

  it('only allows continuing after a completed, non-final round', () => {
    const game = createMatch(createDeck())

    expect(() => continueMatch(game, createDeck())).toThrow(/not ready/)
  })

  it('lets bots lead when the dealer rotation makes a bot first', () => {
    let game = submitHumanBid(createMatch(createDeck()), 1)

    while (game.phase === 'playing') {
      const legalCard = getLegalCards(game.hands[0], game.currentTrick)[0]
      game = playHumanCard(game, legalCard)
    }

    game = submitHumanBid(
      continueMatch(game, createDeck()),
      1,
    )

    expect(game.phase).toBe('playing')
    expect(game.turn).toBe(0)
    expect(game.currentTrick.length).toBeGreaterThan(0)
  })
})
