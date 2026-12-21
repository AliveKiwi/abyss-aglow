import { scoreWindow } from './score-window'
import { buildWindow, type ReelStrip } from './window'

/**
 * Both win and pay are in credits. One credit equals one line bet.
 * Created by AA-022.
 */
export function resolvePaidSpin(stops: readonly number[], baseStrips: readonly ReelStrip[]) {
  const window = buildWindow(baseStrips, stops)
  const score = scoreWindow(window)

  return {
    type: 'base' as const,
    stops: [...stops],
    window,
    wildsInView: score.wildCount,
    wildPositions: score.wildPositions,
    scatterPositions: score.scatterPositions,
    multiplier: 1,
    lineWins: score.lineWins,
    scatter: score.scatter,
    win: score.totalWin,
    freeSpinsAwarded: score.freeSpinsAwarded,
  }
}
