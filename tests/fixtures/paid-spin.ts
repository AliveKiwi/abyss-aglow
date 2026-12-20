import { expect, vi } from 'vitest'
import qa from './qa-forcing.json' with { type: 'json' }

export function scriptedDraw(id: string) {
  const scenario = qa.scenarios.find(example => example.id === id)
  if (!scenario || scenario.reelSet !== 'base') throw new Error(`Missing base scenario: ${id}`)
  let reel = 0
  return vi.fn(() => scenario.stops[reel++])
}

export const anglerWin = {
  balance: 124_950,
  round: {
    id: expect.stringMatching(/\S/),
    lineBet: 5,
    totalBet: 100,
    complete: true,
    acknowledged: true,
    totalWin: 50,
    capped: false,
    freeSpins: null,
  },
  spin: {
    type: 'base',
    stops: [34, 14, 21, 35, 36],
    window: [
      ['H3', 'A', 'H2'], ['TEN', 'WD', 'H4'], ['A', 'Q', 'Q'],
      ['H3', 'K', 'K'], ['H4', 'A', 'Q'],
    ],
    wildPositions: [[1, 1]],
    scatterPositions: [],
    multiplier: 1,
    lineWins: [{
      line: 16, symbol: 'A', count: 3,
      positions: [[0, 1], [1, 1], [2, 0]],
      pay: 10, amount: 50,
    }],
    scatter: null,
    win: 50,
    freeSpinsAwarded: 0,
  },
}
