import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { findSymbolPositions, type ReelWindow } from './window'

type ScatterTable = Partial<Record<number, number>>

const pays: ScatterTable = gameData.scatter.pays
const freeSpins: ScatterTable = gameData.scatter.freeSpins

/** Created by AA-020. Modified by AA-021. */
export function scoreScatters(window: ReelWindow) {
  const positions = findSymbolPositions(window, gameData.scatter.symbol)
  const count = positions.length
  const payTotalBets = pays[count] ?? 0
  const payLineBets = payTotalBets * gameData.bet.lines
  const freeSpinsAwarded = freeSpins[count] ?? 0
  const scatter = payTotalBets
    ? { count, positions, payTotalBets, pay: payLineBets }
    : null

  return { scatterPositions: positions, scatter, freeSpinsAwarded }
}
