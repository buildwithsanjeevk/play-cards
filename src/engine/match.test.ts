import { describe, expect, it } from 'vitest'
import { createDeck, type Card } from './cards'
import {
  continueMatch,
  createMatch,
  getBidWinnerIndex,
  getMatchWinners,
  playHumanCard,
  submitHumanBid,
} from './match'
import { getLegalCards } from './play'
import { calculateRoundScores } from './scoring'

const makeStandardDeck = () => createDeck()

function deckFromHands(hands: Card[][]): Card[] {
  return Array.from({ length: 13 }, (_, cardIndex) =>
    hands.map((hand) => hand[cardIndex]),
  ).flat()
}

function createDeckWithFirstHand(firstHand: Card[]): Card[] {
  const deck = createDeck()
  const firstHandKeys = new Set(
    firstHand.map(({ suit, rank }) => `${suit}-${rank}`),
  )
  const remaining = deck.filter(
    ({ suit, rank }) => !firstHandKeys.has(`${suit}-${rank}`),
  )
  const hands: Card[][] = [firstHand, [], [], []]

  remaining.forEach((card, index) => {
    hands[1 + (index % 3)].push(card)
  })

  return deckFromHands(hands)
}

function createLowCallDeck(): Card[] {
  const deck = createDeck()
  const get = (suit: Card['suit'], rank: Card['rank']) =>
    deck.find((candidate) => candidate.suit === suit && candidate.rank === rank)!

  const botHands = [
    [get('spades', 2), get('clubs', 14), get('clubs', 11)],
    [get('spades', 3), get('diamonds', 14), get('diamonds', 11)],
    [get('spades', 4), get('hearts', 14), get('hearts', 11)],
  ]
  const humanHand = [
    ...deck.filter(
      (candidate) =>
        candidate.suit === 'spades' &&
        ![2, 3, 4].includes(candidate.rank),
    ),
    get('clubs', 13),
    get('diamonds', 13),
    get('hearts', 13),
  ]
  const used = new Set(
    [...botHands.flat(), ...humanHand].map(
      ({ suit, rank }) => `${suit}-${rank}`,
    ),
  )
  const remaining = deck.filter(
    ({ suit, rank }) => !used.has(`${suit}-${rank}`),
  )

  botHands.forEach((hand, botIndex) => {
    hand.push(...remaining.slice(botIndex * 10, botIndex * 10 + 10))
  })

  return deckFromHands([humanHand, ...botHands])
}

describe('Call Break bidding and match', () => {
  it('lets the human bid from 1 to 13, then lets bots bid automatically', () => {
    const opening = createMatch({
      deck: makeStandardDeck(),
      makeDeck: makeStandardDeck,
      firstDealerIndex: 3,
    })
    const playing = submitHumanBid(opening, 13, makeStandardDeck)

    expect(opening.phase).toBe('bidding')
    expect(opening.bids[0]).toBeNull()
    expect(playing.phase).toBe('playing')
    expect(playing.bids.every((bid) => bid !== null)).toBe(true)
    expect(playing.bidWinnerIndex).toBe(
      getBidWinnerIndex(playing.bids, playing.dealerIndex),
    )
    if (playing.bidWinnerIndex === 0) {
      expect(playing.currentTrick).toHaveLength(0)
    } else {
      expect(playing.currentTrick[0]?.playerIndex).toBe(playing.bidWinnerIndex)
    }
    expect(playing.turn).toBe(0)
    expect(() =>
      submitHumanBid(opening, 0, makeStandardDeck),
    ).toThrow(RangeError)
    expect(() =>
      submitHumanBid(opening, 14, makeStandardDeck),
    ).toThrow(RangeError)
  })

  it('breaks a highest-call tie by dealer-next clockwise order', () => {
    expect(getBidWinnerIndex([2, 5, 5, 1], 0)).toBe(1)
    expect(getBidWinnerIndex([2, 5, 5, 1], 1)).toBe(2)
    expect(() => getBidWinnerIndex([2, 5, 5, 1], 4)).toThrow(RangeError)
  })

  it('redeals if any player has no spade', () => {
    const invalidDeck = createDeckWithFirstHand(
      createDeck().filter((candidate) => candidate.suit !== 'spades').slice(0, 13),
    )
    const game = createMatch({
      deck: invalidDeck,
      makeDeck: makeStandardDeck,
      firstDealerIndex: 3,
    })

    expect(game.redealCount).toBe(1)
    expect(game.redealReason).toBe('no-spades')
    expect(game.hands[0].some((candidate) => candidate.suit === 'spades')).toBe(true)
  })

  it('redeals if any player has no face card', () => {
    const deck = createDeck()
    const firstHand = [
      ...deck.filter(
        (candidate) =>
          candidate.suit === 'spades' && candidate.rank < 11,
      ),
      ...deck.filter(
        (candidate) =>
          candidate.suit !== 'spades' && candidate.rank < 11,
      ).slice(0, 4),
    ]
    const invalidDeck = createDeckWithFirstHand(firstHand)
    const game = createMatch({
      deck: invalidDeck,
      makeDeck: makeStandardDeck,
      firstDealerIndex: 3,
    })

    expect(game.redealCount).toBe(1)
    expect(game.redealReason).toBe('no-face-card')
    expect(game.hands.every((hand) => hand.some((candidate) => candidate.rank >= 11))).toBe(true)
  })

  it('redeals with the same dealer when the total calls are below eight', () => {
    const lowCallDeck = createLowCallDeck()
    const game = createMatch({
      deck: lowCallDeck,
      makeDeck: () => lowCallDeck,
      firstDealerIndex: 3,
    })
    const afterBid = submitHumanBid(game, 1, () => lowCallDeck)

    expect(afterBid.phase).toBe('bidding')
    expect(afterBid.roundNumber).toBe(1)
    expect(afterBid.dealerIndex).toBe(game.dealerIndex)
    expect(afterBid.redealCount).toBe(1)
    expect(afterBid.redealReason).toBe('low-bid-total')
    expect(afterBid.redealBidTotal).toBeLessThan(8)
    expect(afterBid.redealBidTotal).toBe(
      afterBid.redealBids?.reduce((total, bid) => total + bid, 0),
    )
    expect(afterBid.redealBids).not.toBeNull()
    expect(afterBid.bidWinnerIndex).toBeNull()
    expect(afterBid.bids).toEqual([null, null, null, null])
  })

  it('scores bids, overtricks, and missed calls', () => {
    expect(
      calculateRoundScores([4, 3, 5, 1], [6, 3, 2, 1]),
    ).toEqual([4.2, 3, -5, 1])
  })

  it('plays thirteen tricks and records the round score', () => {
    let game = submitHumanBid(
      createMatch({
        deck: makeStandardDeck(),
        makeDeck: makeStandardDeck,
        firstDealerIndex: 3,
      }),
      13,
      makeStandardDeck,
    )

    while (game.phase === 'playing') {
      const legalCard = getLegalCards(game.hands[0], game.currentTrick)[0]
      game = playHumanCard(game, legalCard)
    }

    expect(game.phase).toBe('roundComplete')
    expect(game.roundNumber).toBe(1)
    expect(game.history).toHaveLength(1)
    expect(game.tricksWon.reduce((total, tricks) => total + tricks, 0)).toBe(13)
    expect(game.lastTrickWinner).not.toBeNull()
    expect(game.totalScores).toEqual(game.roundScores)
  })

  it('runs 15 rounds, accumulates scores, and names the winner', () => {
    const makeDeck = makeStandardDeck
    let game = createMatch({
      deck: makeDeck(),
      makeDeck,
      firstDealerIndex: 3,
    })

    while (game.phase !== 'matchComplete') {
      if (game.phase === 'bidding') {
        game = submitHumanBid(game, 13, makeDeck)
      } else if (game.phase === 'playing') {
        const legalCard = getLegalCards(game.hands[0], game.currentTrick)[0]
        game = playHumanCard(game, legalCard)
      } else {
        game = continueMatch(game, makeDeck)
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

  it('lets the winning caller lead after dealer rotation', () => {
    let game = submitHumanBid(
      createMatch({
        deck: makeStandardDeck(),
        makeDeck: makeStandardDeck,
        firstDealerIndex: 3,
      }),
      13,
      makeStandardDeck,
    )

    while (game.phase === 'playing') {
      const legalCard = getLegalCards(game.hands[0], game.currentTrick)[0]
      game = playHumanCard(game, legalCard)
    }

    game = submitHumanBid(
      continueMatch(game, makeStandardDeck),
      13,
      makeStandardDeck,
    )

    expect(game.phase).toBe('playing')
    expect(game.bidWinnerIndex).toBe(0)
    expect(game.turn).toBe(0)
    expect(game.currentTrick).toHaveLength(0)
  })

  it('only allows continuing after a completed, non-final round', () => {
    const game = createMatch({
      deck: makeStandardDeck(),
      makeDeck: makeStandardDeck,
      firstDealerIndex: 3,
    })

    expect(() => continueMatch(game, makeStandardDeck)).toThrow(/not ready/)
  })
})
