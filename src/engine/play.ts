import {
  createDeck,
  dealCards,
  shuffleDeck,
  type Card,
  type Hands,
  type Suit,
} from './cards'

export interface PlayedCard {
  playerIndex: number
  card: Card
}

export interface GameState {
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

export function getLegalCards(hand: readonly Card[], leadSuit?: Suit): Card[] {
  if (!leadSuit) return [...hand]

  const followingSuit = hand.filter((card) => card.suit === leadSuit)
  return followingSuit.length > 0 ? followingSuit : [...hand]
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

export function createGame(
  deck: readonly Card[] = shuffleDeck(createDeck()),
): GameState {
  return {
    hands: dealCards(deck),
    currentTrick: [],
    lastTrick: null,
    turn: HUMAN_PLAYER,
    trickNumber: 1,
    tricksWon: [0, 0, 0, 0],
    roundComplete: false,
  }
}

function chooseBotCard(hand: readonly Card[], leadSuit?: Suit): Card {
  const legalCards = getLegalCards(hand, leadSuit)
  return legalCards.reduce((lowest, card) =>
    card.rank < lowest.rank ? card : lowest,
  )
}

function applyCard(
  state: GameState,
  playerIndex: number,
  card: Card,
): GameState {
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

  const leadSuit = state.currentTrick[0]?.card.suit
  const legalCards = getLegalCards(hand, leadSuit)
  if (!legalCards.some(({ suit, rank }) => suit === card.suit && rank === card.rank)) {
    throw new Error('You must follow the suit led when possible.')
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
  const tricksWon = [...state.tricksWon] as GameState['tricksWon']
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

export function playHumanCard(state: GameState, card: Card): GameState {
  let nextState = applyCard(state, HUMAN_PLAYER, card)

  while (!nextState.roundComplete && nextState.turn !== HUMAN_PLAYER) {
    const botIndex = nextState.turn
    const leadSuit = nextState.currentTrick[0]?.card.suit
    const botCard = chooseBotCard(nextState.hands[botIndex], leadSuit)
    nextState = applyCard(nextState, botIndex, botCard)
  }

  return nextState
}
