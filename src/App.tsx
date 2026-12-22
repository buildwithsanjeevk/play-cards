import { useState } from 'react'
import {
  continueMatch,
  createMatch,
  getMatchWinners,
  playHumanCard,
  submitHumanBid,
  type MatchState,
} from './engine/match'
import { getLegalCards } from './engine/play'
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
  bid,
  isDealer,
  active,
}: {
  playerIndex: number
  cardsLeft: number
  tricksWon: number
  bid: number | null
  isDealer: boolean
  active: boolean
}) {
  const isHuman = playerIndex === 0

  return (
    <div className={`player-badge player-${playerIndex}${active ? ' active' : ''}`}>
      <div className="player-avatar">{isHuman ? 'Y' : PLAYERS[playerIndex][0]}</div>
      <div className="player-copy">
        <strong>{PLAYERS[playerIndex]}{isDealer ? ' · D' : ''}</strong>
        <span>
          {bid === null
            ? isDealer
              ? 'Dealer'
              : isHuman
                ? 'You'
                : 'Computer'
            : `Call ${bid} · ${tricksWon} won`}
        </span>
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
  const [game, setGame] = useState<MatchState>(() => createMatch())
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [bidSelection, setBidSelection] = useState(1)
  const [message, setMessage] = useState('Place your call to begin the round.')

  const legalCards = getLegalCards(game.hands[0], game.currentTrick)
  const sortedHand = [...game.hands[0]].sort(
    (first, second) =>
      SUIT_ORDER[first.suit] - SUIT_ORDER[second.suit] ||
      first.rank - second.rank,
  )
  const visibleTrick =
    game.currentTrick.length > 0
      ? game.currentTrick
      : game.phase === 'roundComplete' || game.phase === 'matchComplete'
        ? game.lastTrick ?? []
        : []
  const pendingCard =
    game.phase === 'playing' && game.turn === 0 ? selectedCard : null
  const isMatchComplete = game.phase === 'matchComplete'
  const isRoundComplete = game.phase === 'roundComplete' || isMatchComplete
  const winners = isMatchComplete ? getMatchWinners(game) : []
  const bidTotal = game.bids.reduce<number>(
    (total, bid) => total + (bid ?? 0),
    0,
  )
  const highestCall = Math.max(...game.bids.map((bid) => bid ?? 0))
  const highestCallers = PLAYERS.filter(
    (_, playerIndex) => game.bids[playerIndex] === highestCall,
  )

  function submitBid() {
    try {
      const nextGame = submitHumanBid(game, bidSelection)
      setGame(nextGame)
      if (nextGame.redealCount > game.redealCount && nextGame.redealReason) {
        setMessage(
          redealDescription(
            nextGame.redealReason,
            nextGame.redealBidTotal,
          ),
        )
      } else {
        if (
          nextGame.phase === 'playing' &&
          nextGame.bidWinnerIndex !== null
        ) {
          const winner = nextGame.bidWinnerIndex
          setMessage(
            `${PLAYERS[winner]} wins the highest call (${nextGame.bids[winner]}) and leads trick 1.`,
          )
        } else {
          setMessage('Your call is recorded.')
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not submit your call.')
    }
  }

  function playSelectedCard() {
    if (!selectedCard || game.phase !== 'playing' || game.turn !== 0) return

    try {
      const nextGame = playHumanCard(game, selectedCard)
      setGame(nextGame)
      setSelectedCard(null)
      if (nextGame.phase === 'roundComplete') {
        setMessage(`Round ${nextGame.roundNumber} complete. Your score: ${formatScore(nextGame.roundScores[0])}.`)
      } else if (nextGame.phase === 'matchComplete') {
        setMessage('The 15-round match is complete.')
      } else {
        const tricksCompleted = nextGame.trickNumber - game.trickNumber
        if (tricksCompleted > 0 && nextGame.lastTrickWinner !== null) {
          const winner = PLAYERS[nextGame.lastTrickWinner]
          const laterTricks =
            tricksCompleted > 1
              ? ` Bots also completed ${tricksCompleted - 1} more trick${tricksCompleted === 2 ? '' : 's'}.`
              : ''
          const nextLead =
            nextGame.currentTrick.length > 0
              ? ` Bots have started trick ${nextGame.trickNumber}; play your card.`
              : nextGame.lastTrickWinner === 0
                ? ' You lead the next trick.'
                : ` ${winner} leads the next trick.`
          setMessage(`${winner} won the last trick.${laterTricks}${nextLead}`)
        } else if (nextGame.currentTrick.length > 0) {
          setMessage(
            `${nextGame.currentTrick.length} bot card${nextGame.currentTrick.length === 1 ? '' : 's'} on table. Your turn.`,
          )
        } else {
          setMessage('Your lead for the next trick.')
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not play that card.')
    }
  }

  function startNextRound() {
    try {
      const nextGame = continueMatch(game)
      setGame(nextGame)
      setSelectedCard(null)
      setBidSelection(1)
      setMessage('Place your call to begin the round.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not start the next round.')
    }
  }

  function startNewMatch() {
    setGame(createMatch())
    setSelectedCard(null)
    setBidSelection(1)
    setMessage('Place your call to begin the round.')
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
          SOLO MATCH
        </div>
        <button className="new-deal-button" type="button" onClick={startNewMatch}>
          <span aria-hidden="true">↻</span> New match
        </button>
      </header>

      <section className="game-heading">
        <div>
          <p className="eyebrow">1 PLAYER + 3 BOTS · CLOCKWISE</p>
          <h1>Call Break</h1>
          <p className="subtitle">15 rounds · 13 tricks each · Spades are trump</p>
        </div>
        <div className="round-card">
          <span>ROUND</span>
          <strong>
            {game.roundNumber}
            <small> / 15</small>
          </strong>
        </div>
      </section>

      {game.phase === 'bidding' && (
        <section className="phase-panel bid-panel" aria-label="Place your bid">
          <div className="phase-copy">
            <p className="eyebrow">BIDDING · ROUND {game.roundNumber}</p>
            <h2>How many tricks will you win?</h2>
            <p>
              Calls are 1–13. Bots bid automatically; dealer is {PLAYERS[game.dealerIndex]}.
            </p>
            <p className="bid-total-status">
              Calls placed: {game.bids.filter((bid) => bid !== null).length}/4 ·
              total {bidTotal} · at least 8 is required
            </p>
            {game.redealReason && (
              <p className="redeal-warning" role="status">
                {redealDescription(
                  game.redealReason,
                  game.redealBidTotal,
                )}{' '}
                ({game.redealCount} redeal{game.redealCount === 1 ? '' : 's'} this round)
              </p>
            )}
            {game.redealBids && (
              <div className="redeal-bids">
                Previous calls:{' '}
                {game.redealBids
                  .map((bid, playerIndex) => `${PLAYERS[playerIndex]} ${bid}`)
                  .join(' · ')}
              </div>
            )}
          </div>
          <div className="bid-controls">
            <label htmlFor="bid-selection">Your call</label>
            <select
              id="bid-selection"
              value={bidSelection}
              onChange={(event) => setBidSelection(Number(event.target.value))}
            >
              {Array.from({ length: 13 }, (_, index) => index + 1).map((bid) => (
                <option key={bid} value={bid}>
                  {bid} {bid === 1 ? 'trick' : 'tricks'}
                </option>
              ))}
            </select>
            <button className="play-button" type="button" onClick={submitBid}>
              Confirm call <span aria-hidden="true">↗</span>
            </button>
          </div>
          <div className="bid-summary">
            {game.bids.map((bid, playerIndex) => (
              <span className={bid === null ? '' : 'bid-made'} key={playerIndex}>
                {PLAYERS[playerIndex]} <strong>{bid ?? '—'}</strong>
              </span>
            ))}
          </div>
        </section>
      )}

      {(game.phase === 'playing' || isRoundComplete) &&
        game.bidWinnerIndex !== null && (
        <section className="phase-panel call-summary" aria-label="Round calls">
          <div className="phase-copy">
            <p className="eyebrow">CALLS LOCKED · ROUND {game.roundNumber}</p>
            <h2>
              Bid winner: {PLAYERS[game.bidWinnerIndex]} · call{' '}
              {game.bids[game.bidWinnerIndex]}
            </h2>
            <p>
              {highestCallers.length > 1
                ? `Tied highest calls from ${highestCallers.join(', ')}; dealer-next clockwise tiebreak chose ${PLAYERS[game.bidWinnerIndex]}. `
                : `Highest call from ${PLAYERS[game.bidWinnerIndex]}. `}
              The bid winner leads trick 1; each trick winner leads the next.
              Collection is visual only; scoring is unchanged.
            </p>
          </div>
          <div className="call-total">
            <span>CALL TOTAL</span>
            <strong>{bidTotal}<small> / 8 min</small></strong>
          </div>
          <div className="bid-summary" aria-label="All revealed calls">
            {game.bids.map((bid, playerIndex) => (
              <span className="bid-made" key={playerIndex}>
                {PLAYERS[playerIndex]} <strong>{bid}</strong>
              </span>
            ))}
          </div>
          <div
            className="bid-collection"
            role="status"
            aria-label={`Visual bid collection for ${PLAYERS[game.bidWinnerIndex]}`}
          >
            <div className="collection-coins" aria-hidden="true">
              {game.bids.map((bid, playerIndex) => (
                <span className="collection-coin" key={playerIndex}>
                  {bid}
                </span>
              ))}
            </div>
            <span className="collection-arrow" aria-hidden="true">→</span>
            <div className="collection-winner">
              <span className="winner-mark">
                {PLAYERS[game.bidWinnerIndex][0]}
              </span>
              <span>
                <strong>{PLAYERS[game.bidWinnerIndex]}</strong>
                <small>collects the visual bid pot · leads trick 1</small>
              </span>
            </div>
          </div>
        </section>
      )}

      {isRoundComplete && (
        <section className={`phase-panel result-panel${isMatchComplete ? ' match-result' : ''}`}>
          <div className="phase-copy">
            <p className="eyebrow">
              {isMatchComplete ? 'MATCH COMPLETE' : `ROUND ${game.roundNumber} COMPLETE`}
            </p>
            <h2>
              {isMatchComplete
                ? winners.length === 1
                  ? `${PLAYERS[winners[0]]} wins the match!`
                  : `It's a tie: ${winners.map((winner) => PLAYERS[winner]).join(', ')}`
                : 'Round scores are in'}
            </h2>
            <p>
              {isMatchComplete
                ? 'Highest cumulative score after 15 rounds.'
                : 'Cumulative scores have been updated.'}
            </p>
          </div>
          <div className="result-scores">
            {PLAYERS.map((player, index) => (
              <span key={player}>
                {player} <strong>{formatScore(game.roundScores[index])}</strong>
              </span>
            ))}
          </div>
          <button
            className="play-button"
            type="button"
            onClick={isMatchComplete ? startNewMatch : startNextRound}
          >
            {isMatchComplete ? 'Play again' : 'Next round'} <span aria-hidden="true">→</span>
          </button>
        </section>
      )}

      <section className="game-layout" aria-label="Call Break game table">
        <div className="table-area">
          <div className="felt-table">
            {[1, 2, 3].map((playerIndex) => (
              <PlayerBadge
                key={playerIndex}
                playerIndex={playerIndex}
                cardsLeft={game.hands[playerIndex].length}
                tricksWon={game.tricksWon[playerIndex]}
                bid={game.bids[playerIndex]}
                isDealer={game.dealerIndex === playerIndex}
                active={
                  (game.phase === 'bidding' && game.biddingTurn === playerIndex) ||
                  (game.phase === 'playing' && game.turn === playerIndex)
                }
              />
            ))}
            <PlayerBadge
              playerIndex={0}
              cardsLeft={game.hands[0].length}
              tricksWon={game.tricksWon[0]}
              bid={game.bids[0]}
              isDealer={game.dealerIndex === 0}
              active={
                (game.phase === 'bidding' && game.biddingTurn === 0) ||
                (game.phase === 'playing' && game.turn === 0)
              }
            />

            <div className="table-center">
              <div className="table-watermark">♠</div>
              <p className="table-status">
                {pendingCard
                  ? 'CARD PREVIEW · TAP PLAY TO CONFIRM'
                  : game.phase === 'bidding'
                  ? `${PLAYERS[game.biddingTurn]} CALLING`
                  : game.phase === 'playing'
                    ? `TRICK ${game.trickNumber} · ${game.turn === 0 ? 'YOUR TURN' : `${PLAYERS[game.turn]}'S TURN`}`
                    : isMatchComplete
                      ? 'MATCH COMPLETE'
                      : 'ROUND COMPLETE'}
              </p>
              {game.phase === 'playing' && game.turn === 0 && (
                <p className="table-substatus">
                  {game.currentTrick.length > 0
                    ? `${game.currentTrick.length} opponent card${game.currentTrick.length === 1 ? '' : 's'} played · your turn`
                    : game.lastTrickWinner !== null
                      ? `${PLAYERS[game.lastTrickWinner]} won the previous trick · you lead`
                      : 'You lead the first trick'}
                </p>
              )}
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
                {pendingCard && (
                  <div
                    className="trick-card position-0 pending-card"
                    aria-label={`Preview: ${cardLabel(pendingCard.rank)} of ${pendingCard.suit}, not played`}
                  >
                    <span
                      className={
                        pendingCard.suit === 'hearts' ||
                        pendingCard.suit === 'diamonds'
                          ? 'red'
                          : 'black'
                      }
                    >
                      {cardLabel(pendingCard.rank)}
                      <span>{SUIT_SYMBOLS[pendingCard.suit]}</span>
                    </span>
                  </div>
                )}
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
              <p className="eyebrow">MATCH SCORE · {game.history.length}/15</p>
              <h2>Cumulative points</h2>
            </div>
            <span className="panel-icon">✦</span>
          </div>
          <div className="score-list">
            {PLAYERS.map((player, index) => (
              <div className={`score-row${index === 0 ? ' you' : ''}`} key={player}>
                <span className="score-player">
                  <span className="score-avatar">{index === 0 ? 'Y' : player[0]}</span>
                  <span className="score-player-copy">
                    <strong>{player}</strong>
                    <small>
                      Call {game.bids[index] ?? '—'} · {game.tricksWon[index]} won
                    </small>
                  </span>
                </span>
                <span className="score-values">
                  <small>{isRoundComplete ? formatScore(game.roundScores[index]) : '—'}</small>
                  <strong>{formatScore(game.totalScores[index])}</strong>
                </span>
              </div>
            ))}
          </div>
          <div className="score-legend">
            <span>Round</span>
            <span>Total</span>
          </div>
          <div className="score-note">
            <span className="note-icon">i</span>
            <p>Make your call: score call + 0.1 per extra trick. Miss it: lose your call.</p>
          </div>
        </aside>
      </section>

      <section className="hand-section" aria-label="Your cards">
        <div className="hand-heading">
          <div>
            <p className="eyebrow">YOUR HAND</p>
            <h2>{game.hands[0].length} cards</h2>
          </div>
          <p className="hand-hint">
            {game.phase === 'bidding'
              ? 'Review your cards, then make a call'
              : game.phase === 'playing'
                ? game.turn === 0
                  ? game.currentTrick.length > 0
                  ? 'Follow suit; overtake if possible. If void, play a spade if held'
                    : 'Choose a card to lead'
                  : `${PLAYERS[game.turn]} is playing…`
                : isMatchComplete
                  ? 'Start a new match to play again'
                  : 'Proceed to the next round'}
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
                disabled={!isLegal || game.phase !== 'playing' || game.turn !== 0}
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
            disabled={
              !selectedCard || game.phase !== 'playing' || game.turn !== 0
            }
            onClick={playSelectedCard}
          >
            Play selected card <span aria-hidden="true">↗</span>
          </button>
        </div>
      </section>

      <footer className="game-footer">
        <span>
          CALL BREAK <span>·</span> 15-ROUND PRACTICE MATCH
        </span>
        <span>Scores are saved for this match only</span>
      </footer>
    </main>
  )
}

function formatScore(score: number): string {
  return score > 0 ? `+${score.toFixed(1)}` : score.toFixed(1)
}

function redealDescription(
  reason: NonNullable<MatchState['redealReason']>,
  bidTotal?: number | null,
): string {
  if (reason === 'no-spades') {
    return 'A player had no spades, so the same dealer redealt.'
  }
  if (reason === 'no-face-card') {
    return 'A player had no J, Q, K, or A, so the same dealer redealt.'
  }
  return `Calls totaled ${bidTotal ?? 'less than 8'}; at least 8 is required. The same dealer redealt.`
}

export default App
