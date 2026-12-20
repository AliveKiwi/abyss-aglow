import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { ReelWindow } from './window'

type ScatterTable = Partial<Record<number, number>>

const pays: ScatterTable = gameData.scatter.pays
const freeSpins: ScatterTable = gameData.scatter.freeSpins

export function scoreScatters(window: ReelWindow) {
  const positions = []
  for (const [reel, column] of window.entries()) {
    for (const [row, symbol] of column.entries()) {
      if (symbol === gameData.scatter.symbol) positions.push([reel, row] as const)
    }
  }

  const count = positions.length
  const payTotalBets = pays[count] ?? 0
  const payLineBets = payTotalBets * gameData.bet.lines
  const freeSpinsAwarded = freeSpins[count] ?? 0
  const scatter = payTotalBets
    ? { count, positions, payTotalBets, pay: payLineBets }
    : null

  return { scatterPositions: positions, scatter, freeSpinsAwarded }
}
