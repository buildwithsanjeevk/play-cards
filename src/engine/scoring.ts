export type PlayerScores = [number, number, number, number]

export interface RoundResult {
  roundNumber: number
  bids: PlayerScores
  tricksWon: PlayerScores
  scores: PlayerScores
}

export function calculateRoundScores(
  bids: PlayerScores,
  tricksWon: PlayerScores,
): PlayerScores {
  return bids.map((bid, playerIndex) => {
    const won = tricksWon[playerIndex]
    return won < bid ? -bid : Math.round((bid + (won - bid) * 0.1) * 10) / 10
  }) as PlayerScores
}

export function getMatchWinners(scores: PlayerScores): number[] {
  const highestScore = Math.max(...scores)
  return scores.flatMap((score, playerIndex) =>
    score === highestScore ? [playerIndex] : [],
  )
}
