import {
  createDeck,
  shuffleDeck,
  type Card,
  type Hands,
} from './cards'
import { estimateBotBid } from './bidding'
import {
  advanceRoundBots,
  createRound,
  playRoundHumanCard,
  type RoundState,
} from './play'
import {
  calculateRoundScores,
  type PlayerScores,
  type RoundResult,
} from './scoring'

export const MATCH_ROUNDS = 15
export const HUMAN_PLAYER = 0

export type MatchPhase =
  | 'bidding'
  | 'playing'
  | 'roundComplete'
  | 'matchComplete'

export type RedealReason = 'no-spades' | 'no-face-card' | 'low-bid-total'

type Bids = [number | null, number | null, number | null, number | null]
type DeckFactory = () => readonly Card[]

export interface MatchOptions {
  deck?: readonly Card[]
  makeDeck?: DeckFactory
  firstDealerIndex?: number
}

export interface MatchState extends RoundState {
  roundNumber: number
  dealerIndex: number
  bids: Bids
  bidWinnerIndex: number | null
  biddingTurn: number
  phase: MatchPhase
  roundScores: PlayerScores
  totalScores: PlayerScores
  history: RoundResult[]
  redealCount: number
  redealReason: RedealReason | null
  redealBidTotal: number | null
  redealBids: PlayerScores | null
}

interface BiddingRoundOptions {
  deck: readonly Card[]
  makeDeck: DeckFactory
  roundNumber: number
  dealerIndex: number
  totalScores: PlayerScores
  history: RoundResult[]
  redealCount: number
  redealReason: RedealReason | null
  redealBidTotal: number | null
  redealBids: PlayerScores | null
}

const makeShuffledDeck: DeckFactory = () => shuffleDeck(createDeck())

function getInvalidDealReason(hands: Hands): RedealReason | null {
  if (hands.some((hand) => !hand.some((card) => card.suit === 'spades'))) {
    return 'no-spades'
  }
  if (hands.some((hand) => !hand.some((card) => card.rank >= 11))) {
    return 'no-face-card'
  }
  return null
}

function advanceBotBids(state: MatchState, makeDeck: DeckFactory): MatchState {
  let next = state

  while (next.phase === 'bidding') {
    if (next.bids.every((bid) => bid !== null)) {
      const completedBids = next.bids.map((bid) => {
        if (bid === null) {
          throw new Error('Cannot resolve the auction before all calls are made.')
        }
        return bid
      }) as PlayerScores
      const bidTotal = completedBids.reduce((total, bid) => total + bid, 0)
      if (bidTotal < 8) {
        return createBiddingRound({
          deck: makeDeck(),
          makeDeck,
          roundNumber: next.roundNumber,
          dealerIndex: next.dealerIndex,
          totalScores: next.totalScores,
          history: next.history,
          redealCount: next.redealCount + 1,
          redealReason: 'low-bid-total',
          redealBidTotal: bidTotal,
          redealBids: completedBids,
        })
      }

      const bidWinnerIndex = getBidWinnerIndex(
        completedBids,
        next.dealerIndex,
      )
      const playingState = {
        ...next,
        phase: 'playing' as const,
        bidWinnerIndex,
        turn: bidWinnerIndex,
      }
      return {
        ...playingState,
        ...advanceRoundBots(playingState),
      }
    }

    if (next.biddingTurn === HUMAN_PLAYER) return next

    const playerIndex = next.biddingTurn
    const bids = [...next.bids] as Bids
    bids[playerIndex] = estimateBotBid(next.hands[playerIndex])
    next = {
      ...next,
      bids,
      biddingTurn: (playerIndex + 1) % 4,
    }
  }

  return next
}

function createBiddingRound(
  options: BiddingRoundOptions,
  attempts = 0,
): MatchState {
  if (attempts >= 100) {
    throw new Error('Could not deal a valid hand after 100 redeals.')
  }

  const firstPlayerIndex = (options.dealerIndex + 1) % 4
  const round = createRound(options.deck, firstPlayerIndex)
  const invalidReason = getInvalidDealReason(round.hands)

  if (invalidReason) {
    return createBiddingRound(
      {
        ...options,
        deck: options.makeDeck(),
        redealCount: options.redealCount + 1,
        redealReason: invalidReason,
        redealBidTotal: null,
        redealBids: null,
      },
      attempts + 1,
    )
  }

  return advanceBotBids(
    {
      ...round,
      roundNumber: options.roundNumber,
      dealerIndex: options.dealerIndex,
      bids: [null, null, null, null],
      bidWinnerIndex: null,
      biddingTurn: firstPlayerIndex,
      phase: 'bidding',
      roundScores: [0, 0, 0, 0],
      totalScores: options.totalScores,
      history: options.history,
      redealCount: options.redealCount,
      redealReason: options.redealReason,
      redealBidTotal: options.redealBidTotal,
      redealBids: options.redealBids,
    },
    options.makeDeck,
  )
}

export function getBidWinnerIndex(
  bids: readonly (number | null)[],
  dealerIndex: number,
): number {
  if (!Number.isInteger(dealerIndex) || dealerIndex < 0 || dealerIndex > 3) {
    throw new RangeError('The dealer index must be between 0 and 3.')
  }
  if (bids.length !== 4) {
    throw new RangeError('A bid winner requires exactly four calls.')
  }

  const completedBids = bids.map((bid) => {
    if (bid === null) {
      throw new Error('Cannot determine a bid winner before all calls are made.')
    }
    return bid
  })
  const highestBid = Math.max(...completedBids)
  for (let distance = 1; distance <= 4; distance += 1) {
    const playerIndex = (dealerIndex + distance) % 4
    if (completedBids[playerIndex] === highestBid) return playerIndex
  }

  throw new Error('No bid winner could be determined.')
}

export function createMatch(options: MatchOptions = {}): MatchState {
  const makeDeck = options.makeDeck ?? makeShuffledDeck
  const dealerIndex =
    options.firstDealerIndex ?? Math.floor(Math.random() * 4)
  if (!Number.isInteger(dealerIndex) || dealerIndex < 0 || dealerIndex > 3) {
    throw new RangeError('The first dealer index must be between 0 and 3.')
  }

  return createBiddingRound({
    deck: options.deck ?? makeDeck(),
    makeDeck,
    roundNumber: 1,
    dealerIndex,
    totalScores: [0, 0, 0, 0],
    history: [],
    redealCount: 0,
    redealReason: null,
    redealBidTotal: null,
    redealBids: null,
  })
}

export function submitHumanBid(
  state: MatchState,
  bid: number,
  makeDeck: DeckFactory = makeShuffledDeck,
): MatchState {
  if (state.phase !== 'bidding' || state.biddingTurn !== HUMAN_PLAYER) {
    throw new Error('It is not your turn to bid.')
  }
  if (!Number.isInteger(bid) || bid < 1 || bid > 13) {
    throw new RangeError('A bid must be a whole number from 1 to 13.')
  }

  const bids = [...state.bids] as Bids
  bids[HUMAN_PLAYER] = bid

  return advanceBotBids(
    {
      ...state,
      bids,
      biddingTurn: (HUMAN_PLAYER + 1) % 4,
    },
    makeDeck,
  )
}

function completeRound(state: MatchState): MatchState {
  const bids = state.bids.map((bid) => {
    if (bid === null) {
      throw new Error('Cannot score a round before all bids are made.')
    }
    return bid
  }) as PlayerScores
  const scores = calculateRoundScores(bids, state.tricksWon)
  const totalScores = state.totalScores.map(
    (total, playerIndex) =>
      Math.round((total + scores[playerIndex]) * 10) / 10,
  ) as PlayerScores
  const result: RoundResult = {
    roundNumber: state.roundNumber,
    bids,
    tricksWon: [...state.tricksWon] as PlayerScores,
    scores,
  }

  return {
    ...state,
    phase:
      state.roundNumber === MATCH_ROUNDS ? 'matchComplete' : 'roundComplete',
    roundScores: scores,
    totalScores,
    history: [...state.history, result],
  }
}

export function playHumanCard(state: MatchState, card: Card): MatchState {
  if (state.phase !== 'playing') {
    throw new Error('Cards can only be played after all bids are made.')
  }

  const round = playRoundHumanCard(state, card)
  const next = { ...state, ...round }

  return round.roundComplete ? completeRound(next) : next
}

export function continueMatch(
  state: MatchState,
  makeDeck: DeckFactory = makeShuffledDeck,
): MatchState {
  if (state.phase !== 'roundComplete') {
    throw new Error('The next round is not ready yet.')
  }

  return createBiddingRound({
    deck: makeDeck(),
    makeDeck,
    roundNumber: state.roundNumber + 1,
    dealerIndex: (state.dealerIndex + 1) % 4,
    totalScores: state.totalScores,
    history: state.history,
    redealCount: 0,
    redealReason: null,
    redealBidTotal: null,
    redealBids: null,
  })
}

export function getMatchWinners(state: MatchState): number[] {
  if (state.phase !== 'matchComplete') {
    throw new Error('Match winners are available after round 15.')
  }

  const highestScore = Math.max(...state.totalScores)
  return state.totalScores.flatMap((score, playerIndex) =>
    score === highestScore ? [playerIndex] : [],
  )
}
