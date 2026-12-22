import { createDeck, shuffleDeck, type Card } from './cards'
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

type Bids = [number | null, number | null, number | null, number | null]

export interface MatchState extends RoundState {
  roundNumber: number
  dealerIndex: number
  bids: Bids
  biddingTurn: number
  phase: MatchPhase
  roundScores: PlayerScores
  totalScores: PlayerScores
  history: RoundResult[]
}

function advanceBotBids(state: MatchState): MatchState {
  let next = state

  while (next.phase === 'bidding') {
    if (next.bids.every((bid) => bid !== null)) {
      const playingState = {
        ...next,
        phase: 'playing' as const,
        turn: (next.dealerIndex + 1) % 4,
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

function createFirstRound(deck: readonly Card[]): MatchState {
  const dealerIndex = 3
  const firstPlayerIndex = (dealerIndex + 1) % 4

  return advanceBotBids({
    ...createRound(deck, firstPlayerIndex),
    roundNumber: 1,
    dealerIndex,
    bids: [null, null, null, null],
    biddingTurn: firstPlayerIndex,
    phase: 'bidding',
    roundScores: [0, 0, 0, 0],
    totalScores: [0, 0, 0, 0],
    history: [],
  })
}

export function createMatch(deck: readonly Card[] = shuffleDeck(createDeck())): MatchState {
  return createFirstRound(deck)
}

export function submitHumanBid(state: MatchState, bid: number): MatchState {
  if (state.phase !== 'bidding' || state.biddingTurn !== HUMAN_PLAYER) {
    throw new Error('It is not your turn to bid.')
  }
  if (!Number.isInteger(bid) || bid < 1 || bid > 13) {
    throw new RangeError('A bid must be a whole number from 1 to 13.')
  }

  const bids = [...state.bids] as Bids
  bids[HUMAN_PLAYER] = bid

  return advanceBotBids({
    ...state,
    bids,
    biddingTurn: (HUMAN_PLAYER + 1) % 4,
  })
}

function completeRound(state: MatchState): MatchState {
  const bids = state.bids.map((bid) => {
    if (bid === null) throw new Error('Cannot score a round before all bids are made.')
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
  const history = [...state.history, result]

  return {
    ...state,
    phase:
      state.roundNumber === MATCH_ROUNDS ? 'matchComplete' : 'roundComplete',
    roundScores: scores,
    totalScores,
    history,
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
  deck: readonly Card[] = shuffleDeck(createDeck()),
): MatchState {
  if (state.phase !== 'roundComplete') {
    throw new Error('The next round is not ready yet.')
  }

  const dealerIndex = (state.dealerIndex + 1) % 4
  const firstPlayerIndex = (dealerIndex + 1) % 4

  return advanceBotBids({
    ...state,
    ...createRound(deck, firstPlayerIndex),
    roundNumber: state.roundNumber + 1,
    dealerIndex,
    bids: [null, null, null, null],
    biddingTurn: firstPlayerIndex,
    phase: 'bidding',
    roundScores: [0, 0, 0, 0],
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
