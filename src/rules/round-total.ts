import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }

type RoundTotals = { totalWin: number, featureWin: number }

const roundCapCredits = gameData.winCap.totalBetMultiple * gameData.bet.lines

/**
 * The paid trigger uses part of the round limit. All amounts are in credits.
 * Created by AA-036. Modified by AA-037.
 */
export function creditFreeSpin(totals: RoundTotals, uncappedWin: number) {
  const room = roundCapCredits - totals.totalWin
  const creditedWin = Math.min(uncappedWin, room)

  return {
    totalWin: totals.totalWin + creditedWin,
    featureWin: totals.featureWin + creditedWin,
    creditedWin,
    capReached: uncappedWin >= room,
  }
}
