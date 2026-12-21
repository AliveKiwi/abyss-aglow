import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { scoreLine } from './line-win'
import { tracePayline } from './paylines'
import { scoreScatters } from './scatters'
import { findSymbolPositions, type ReelWindow } from './window'

const { paylines, paytable } = gameData

/** Created by AA-021. */
function scoreLines(window: ReelWindow) {
  const lineWins = []
  let lineCredits = 0

  for (let line = 1; line <= paylines.length; line++) {
    const cells = tracePayline(window, paylines, line)
    const win = scoreLine(cells, paytable)
    if (win.symbol === null) continue

    lineWins.push({ line, ...win })
    lineCredits += win.pay
  }

  return { lineWins, lineCredits }
}

/** Created by AA-019. Modified by AA-021. */
export function scoreWindow(window: ReelWindow) {
  const { lineWins, lineCredits } = scoreLines(window)
  const { scatter, scatterPositions, freeSpinsAwarded } = scoreScatters(window)
  const wildPositions = findSymbolPositions(window, gameData.wild.symbol)

  return {
    lineWins,
    lineCredits,
    scatter,
    scatterPositions,
    freeSpinsAwarded,
    wildPositions,
    wildCount: wildPositions.length,
    totalWin: lineCredits + (scatter?.pay ?? 0),
  }
}
