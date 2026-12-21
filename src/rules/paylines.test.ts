import { expect, test } from 'vitest'
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { tracePayline } from './paylines'

const window = [
  ['A0', 'A1', 'A2'],
  ['B0', 'B1', 'B2'],
  ['C0', 'C1', 'C2'],
  ['D0', 'D1', 'D2'],
  ['E0', 'E1', 'E2'],
] as const
const { paylines } = gameData

// Created by AA-016.
test('line 14 zigzags between the top and middle rows', () => {
  expect(tracePayline(window, paylines, 14)).toEqual([
    { symbol: 'A0', position: [0, 0] },
    { symbol: 'B1', position: [1, 1] },
    { symbol: 'C0', position: [2, 0] },
    { symbol: 'D1', position: [3, 1] },
    { symbol: 'E0', position: [4, 0] },
  ])
})

// Created by AA-016.
test.each([
  [1, ['A1', 'B1', 'C1', 'D1', 'E1']],
  [20, ['A0', 'B2', 'C2', 'D2', 'E0']],
])('line %i selects the expected symbols from left to right', (lineNumber, expected) => {
  const cells = tracePayline(window, paylines, lineNumber)
  // Callback created by AA-016.
  expect(cells.map(cell => cell.symbol)).toEqual(expected)
})

// Created by AA-016.
test('line numbers follow the supplied paths', () => {
  const cells = tracePayline(window, [[2, 0, 2, 0, 2]], 1)
  // Callback created by AA-016.
  expect(cells.map(cell => cell.symbol)).toEqual(['A2', 'B0', 'C2', 'D0', 'E2'])
})

// Created by AA-016.
test('all 20 paths select one cell per reel without changing the inputs', () => {
  const reels = structuredClone(window)
  const paths = structuredClone(paylines)
  expect(paths).toHaveLength(20)

  for (const [index, rows] of paylines.entries()) {
    const cells = tracePayline(reels, paths, index + 1)
    expect(cells).toHaveLength(5)
    // Callback created by AA-016.
    cells.forEach(({ symbol, position }, reel) => {
      expect(position).toEqual([reel, rows[reel]])
      expect(symbol).toBe(window[reel][rows[reel]])
    })
  }

  expect(reels).toEqual(window)
  expect(paths).toEqual(paylines)
})

// Created by AA-016.
test.each([0, 21, 1.5])('rejects invalid line number %s', lineNumber => {
  // Callback created by AA-016.
  expect(() => tracePayline(window, paylines, lineNumber)).toThrow(RangeError)
})
