import { createDeck, dealCards, shuffleDeck, type Card, type Hands, type Suit } from './cards'

export interface PlayedCard {
  playerIndex: number
  card: Card
}

export interface RoundState {
  hands: Hands
  currentTrick: PlayedCard[]
  lastTrick: PlayedCard[] | null
  turn: number
  trickNumber: number
  tricksWon: [number, number, number, number]
  roundComplete: boolean
}

const PLAYER_COUNT = 4
const HUMAN_PLAYER = 0

export function getLegalCards(
  hand: readonly Card[],
  trick: readonly PlayedCard[] = [],
): Card[] {
  const leadSuit = trick[0]?.card.suit
  if (!leadSuit) return [...hand]

  const followingSuit = hand.filter((card) => card.suit === leadSuit)
  if (followingSuit.length > 0) return followingSuit

  const spadesInHand = hand.filter((card) => card.suit === 'spades')
  if (spadesInHand.length === 0) return [...hand]

  const highestSpade = trick
    .filter(({ card }) => card.suit === 'spades')
    .reduce<number | undefined>(
      (highest, { card }) =>
        highest === undefined || card.rank > highest ? card.rank : highest,
      undefined,
    )
  const winningSpades = spadesInHand.filter(
    (card) => highestSpade === undefined || card.rank > highestSpade,
  )

  return winningSpades.length > 0 ? winningSpades : [...hand]
}

export function getTrickWinner(trick: readonly PlayedCard[]): number {
  if (trick.length !== PLAYER_COUNT) {
    throw new RangeError('A trick must contain exactly four cards.')
  }

  const leadSuit = trick[0].card.suit
  const trumps = trick.filter(({ card }) => card.suit === 'spades')
  const winningCards =
    trumps.length > 0
      ? trumps
      : trick.filter(({ card }) => card.suit === leadSuit)

  return winningCards.reduce((winner, candidate) =>
    candidate.card.rank > winner.card.rank ? candidate : winner,
  ).playerIndex
}

export function createRound(
  deck: readonly Card[] = shuffleDeck(createDeck()),
  firstPlayerIndex = 0,
): RoundState {
  return {
    hands: dealCards(deck, firstPlayerIndex),
    currentTrick: [],
    lastTrick: null,
    turn: firstPlayerIndex,
    trickNumber: 1,
    tricksWon: [0, 0, 0, 0],
    roundComplete: false,
  }
}

function chooseBotCard(hand: readonly Card[], trick: readonly PlayedCard[]): Card {
  const legalCards = getLegalCards(hand, trick)
  return legalCards.reduce((lowest, card) =>
    card.rank < lowest.rank ? card : lowest,
  )
}

function applyCard(
  state: RoundState,
  playerIndex: number,
  card: Card,
): RoundState {
  if (state.roundComplete || state.turn !== playerIndex) {
    throw new Error('It is not this player’s turn.')
  }

  const hand = state.hands[playerIndex]
  const cardIndex = hand.findIndex(
    (heldCard) => heldCard.suit === card.suit && heldCard.rank === card.rank,
  )
  if (cardIndex === -1) {
    throw new Error('This player does not hold that card.')
  }

  const legalCards = getLegalCards(hand, state.currentTrick)
  if (!legalCards.some(({ suit, rank }) => suit === card.suit && rank === card.rank)) {
    throw new Error('That card is not legal for this trick.')
  }

  const hands = state.hands.map((playerHand) => [...playerHand]) as Hands
  hands[playerIndex].splice(cardIndex, 1)
  const currentTrick = [...state.currentTrick, { playerIndex, card }]

  if (currentTrick.length < PLAYER_COUNT) {
    return {
      ...state,
      hands,
      currentTrick,
      turn: (playerIndex + 1) % PLAYER_COUNT,
    }
  }

  const winner = getTrickWinner(currentTrick)
  const tricksWon = [...state.tricksWon] as RoundState['tricksWon']
  tricksWon[winner] += 1
  const trickNumber = state.trickNumber + 1

  return {
    ...state,
    hands,
    currentTrick: [],
    lastTrick: currentTrick,
    turn: winner,
    trickNumber,
    tricksWon,
    roundComplete: trickNumber > 13,
  }
}

export function advanceRoundBots(state: RoundState): RoundState {
  let nextState = state
  while (!nextState.roundComplete && nextState.turn !== HUMAN_PLAYER) {
    const botIndex = nextState.turn
    const botCard = chooseBotCard(nextState.hands[botIndex], nextState.currentTrick)
    nextState = applyCard(nextState, botIndex, botCard)
  }

  return nextState
}

export function playRoundHumanCard(state: RoundState, card: Card): RoundState {
  return advanceRoundBots(applyCard(state, HUMAN_PLAYER, card))
}

export function getLeadSuit(trick: readonly PlayedCard[]): Suit | undefined {
  return trick[0]?.card.suit
}
