import { useState } from 'react'
import { createGame, getLegalCards, playHumanCard, type GameState } from './engine/play'
import type { Card, Suit } from './engine/cards'
import './App.css'

const PLAYERS = ['You', 'Maya', 'Arjun', 'Zoya']
const SUIT_SYMBOLS: Record<Suit, string> = {
  clubs: '♣',
  diamonds: '♦',
  hearts: '♥',
  spades: '♠',
}
const SUIT_ORDER: Record<Suit, number> = {
  clubs: 0,
  diamonds: 1,
  hearts: 2,
  spades: 3,
}

function cardLabel(rank: number): string {
  if (rank === 14) return 'A'
  if (rank === 13) return 'K'
  if (rank === 12) return 'Q'
  if (rank === 11) return 'J'
  return String(rank)
}

function CardFace({
  card,
  selected,
  disabled,
  onClick,
}: {
  card: Card
  selected: boolean
  disabled: boolean
  onClick: () => void
}) {
  const color =
    card.suit === 'hearts' || card.suit === 'diamonds' ? 'red' : 'black'

  return (
    <button
      type="button"
      className={`playing-card ${color}${selected ? ' selected' : ''}`}
      aria-label={`${cardLabel(card.rank)} of ${card.suit}`}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="card-corner">
        <strong>{cardLabel(card.rank)}</strong>
        <span>{SUIT_SYMBOLS[card.suit]}</span>
      </span>
      <span className="card-center-suit">{SUIT_SYMBOLS[card.suit]}</span>
      <span className="card-corner card-corner-bottom">
        <strong>{cardLabel(card.rank)}</strong>
        <span>{SUIT_SYMBOLS[card.suit]}</span>
      </span>
    </button>
  )
}

function PlayerBadge({
  playerIndex,
  cardsLeft,
  tricksWon,
  active,
}: {
  playerIndex: number
  cardsLeft: number
  tricksWon: number
  active: boolean
}) {
  const isHuman = playerIndex === 0

  return (
    <div className={`player-badge player-${playerIndex}${active ? ' active' : ''}`}>
      <div className="player-avatar">{isHuman ? 'Y' : PLAYERS[playerIndex][0]}</div>
      <div className="player-copy">
        <strong>{PLAYERS[playerIndex]}</strong>
        <span>{isHuman ? 'You' : 'Computer'} · {tricksWon} tricks</span>
      </div>
      <div className="cards-left" aria-label={`${cardsLeft} cards left`}>
        <span className="mini-card" />
        <span className="mini-card" />
        <strong>{cardsLeft}</strong>
      </div>
    </div>
  )
}

function App() {
  const [game, setGame] = useState<GameState>(() => createGame())
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [message, setMessage] = useState('Your turn — choose a card to lead.')

  const leadSuit = game.currentTrick[0]?.card.suit
  const legalCards = getLegalCards(game.hands[0], leadSuit)
  const sortedHand = [...game.hands[0]].sort(
    (first, second) =>
      SUIT_ORDER[first.suit] - SUIT_ORDER[second.suit] ||
      first.rank - second.rank,
  )
  const visibleTrick =
    game.currentTrick.length > 0 ? game.currentTrick : game.lastTrick ?? []

  function playSelectedCard() {
    if (!selectedCard || game.turn !== 0 || game.roundComplete) return

    try {
      const nextGame = playHumanCard(game, selectedCard)
      setGame(nextGame)
      setSelectedCard(null)
      if (nextGame.roundComplete) {
        setMessage(`Round complete — you won ${nextGame.tricksWon[0]} tricks.`)
      } else if (nextGame.currentTrick.length > 0) {
        setMessage('Follow suit if you can, then play your card.')
      } else {
        const winner = nextGame.lastTrick?.find(
          ({ playerIndex }) => playerIndex === nextGame.turn,
        )
        setMessage(
          `${winner ? PLAYERS[winner.playerIndex] : 'A player'} won the trick. Your turn.`,
        )
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not play that card.',
      )
    }
  }

  function startNewDeal() {
    setGame(createGame())
    setSelectedCard(null)
    setMessage('Your turn — choose a card to lead.')
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Call Break home">
          <span className="brand-mark">♠</span>
          <span>
            CALL<span className="brand-light">BREAK</span>
          </span>
        </a>
        <div className="topbar-meta">
          <span className="online-dot" />
          PRACTICE TABLE
        </div>
        <button className="new-deal-button" type="button" onClick={startNewDeal}>
          <span aria-hidden="true">↻</span> New deal
        </button>
      </header>

      <section className="game-heading">
        <div>
          <p className="eyebrow">SOLO · 1 PLAYER + 3 BOTS</p>
          <h1>Call Break</h1>
          <p className="subtitle">Four players. Thirteen tricks. Spades are trump.</p>
        </div>
        <div className="round-card">
          <span>TRICK</span>
          <strong>
            {Math.min(game.trickNumber, 13)}
            <small> / 13</small>
          </strong>
        </div>
      </section>

      <section className="game-layout" aria-label="Call Break game table">
        <div className="table-area">
          <div className="felt-table">
            {[1, 2, 3].map((playerIndex) => (
              <PlayerBadge
                key={playerIndex}
                playerIndex={playerIndex}
                cardsLeft={game.hands[playerIndex].length}
                tricksWon={game.tricksWon[playerIndex]}
                active={game.turn === playerIndex && !game.roundComplete}
              />
            ))}
            <PlayerBadge
              playerIndex={0}
              cardsLeft={game.hands[0].length}
              tricksWon={game.tricksWon[0]}
              active={game.turn === 0 && !game.roundComplete}
            />

            <div className="table-center">
              <div className="table-watermark">♠</div>
              <p className="table-status">
                {game.roundComplete
                  ? 'ROUND COMPLETE'
                  : game.currentTrick.length > 0
                    ? `${PLAYERS[game.turn]}'s turn`
                    : `TRICK ${Math.min(game.trickNumber, 13)}`}
              </p>
              <div className="trick-cards" aria-live="polite">
                {visibleTrick.map(({ playerIndex, card }) => (
                  <div
                    className={`trick-card position-${playerIndex}`}
                    key={`${playerIndex}-${card.suit}-${card.rank}`}
                    aria-label={`${PLAYERS[playerIndex]} played ${cardLabel(card.rank)} of ${card.suit}`}
                  >
                    <span
                      className={
                        card.suit === 'hearts' || card.suit === 'diamonds'
                          ? 'red'
                          : 'black'
                      }
                    >
                      {cardLabel(card.rank)}
                      <span>{SUIT_SYMBOLS[card.suit]}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="table-caption">
            <span className="spade-key">♠</span>
            <span>Spades are trump</span>
            <span className="caption-divider" />
            <span>{message}</span>
          </div>
        </div>

        <aside className="score-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">THIS DEAL</p>
              <h2>Tricks won</h2>
            </div>
            <span className="panel-icon">✦</span>
          </div>
          <div className="score-list">
            {PLAYERS.map((player, index) => (
              <div className={`score-row${index === 0 ? ' you' : ''}`} key={player}>
                <span className="score-player">
                  <span className="score-avatar">{index === 0 ? 'Y' : player[0]}</span>
                  {player}
                </span>
                <strong>{game.tricksWon[index]}</strong>
              </div>
            ))}
          </div>
          <div className="score-note">
            <span className="note-icon">i</span>
            <p>Follow the suit led whenever possible. A spade beats any other suit.</p>
          </div>
          <button
            className="new-deal-secondary"
            type="button"
            onClick={startNewDeal}
          >
            Deal new cards <span aria-hidden="true">→</span>
          </button>
        </aside>
      </section>

      <section className="hand-section" aria-label="Your cards">
        <div className="hand-heading">
          <div>
            <p className="eyebrow">YOUR HAND</p>
            <h2>{game.hands[0].length} cards</h2>
          </div>
          <p className="hand-hint">
            {game.roundComplete
              ? 'Deal again to play another hand.'
              : game.turn === 0
                ? leadSuit
                  ? `Follow ${leadSuit} if you can`
                  : 'Select a card to lead the trick'
                : `${PLAYERS[game.turn]} is playing…`}
          </p>
        </div>
        <div className="hand-cards">
          {sortedHand.map((card) => {
            const isLegal = legalCards.some(
              (legalCard) =>
                legalCard.suit === card.suit && legalCard.rank === card.rank,
            )
            const isSelected =
              selectedCard?.suit === card.suit && selectedCard.rank === card.rank

            return (
              <CardFace
                key={`${card.suit}-${card.rank}`}
                card={card}
                selected={isSelected}
                disabled={!isLegal || game.turn !== 0 || game.roundComplete}
                onClick={() => setSelectedCard(card)}
              />
            )
          })}
        </div>
        <div className="hand-actions">
          <span className="hand-count">
            {game.hands[0].length > 0
              ? `${game.hands[0].length} cards remaining`
              : 'No cards remaining'}
          </span>
          <button
            className="play-button"
            type="button"
            disabled={!selectedCard || game.turn !== 0 || game.roundComplete}
            onClick={playSelectedCard}
          >
            Play card <span aria-hidden="true">↗</span>
          </button>
        </div>
      </section>

      <footer className="game-footer">
        <span>
          CALL BREAK <span>·</span> PRACTICE MODE
        </span>
        <span>Cards stay on this device</span>
      </footer>
    </main>
  )
}

export default App
