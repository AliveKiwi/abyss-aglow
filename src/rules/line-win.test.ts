import { expect, test } from 'vitest'
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { scoreLine } from './line-win'
import { tracePayline } from './paylines'
import { buildWindow } from './window'

/** Created by AA-017. */
function scoreMiddleRow(...symbols: string[]) {
  // Callback created by AA-017.
  const cells = symbols.map((symbol, reel) => ({
    symbol,
    position: [reel, 1] as const,
  }))
  return scoreLine(cells, gameData.paytable)
}

// Created by AA-017.
test('two Octopuses from reel one pay five line credits', () => {
  expect(scoreMiddleRow('H1', 'H1', 'K', 'Q', 'J')).toEqual({
    symbol: 'H1', count: 2, pay: 5, positions: [[0, 1], [1, 1]],
  })
})

// Created by AA-017.
test('two Aces from reel one pay zero', () => {
  expect(scoreMiddleRow('A', 'A', 'K', 'Q', 'J').pay).toBe(0)
})

// Created by AA-017.
test('four Turtles starting on reel two pay zero', () => {
  expect(scoreMiddleRow('K', 'H3', 'H3', 'H3', 'H3').pay).toBe(0)
})

// Created by AA-017.
test('an Ace after a gap does not extend the three-Ace run', () => {
  expect(scoreMiddleRow('A', 'A', 'A', 'K', 'A')).toEqual({
    symbol: 'A', count: 3, pay: 10, positions: [[0, 1], [1, 1], [2, 1]],
  })
})

// Created by AA-017.
test('a five-reel match uses the full paytable entry', () => {
  expect(scoreMiddleRow('H2', 'H2', 'H2', 'H2', 'H2').pay).toBe(500)
})

// Created by AA-017.
test('a zigzag win keeps the original positions of just the paying cells', () => {
  const window = [
    ['H4', 'A', 'K'],
    ['A', 'H4', 'K'],
    ['H4', 'A', 'K'],
    ['A', 'H4', 'K'],
    ['Q', 'A', 'K'],
  ]
  const cells = tracePayline(window, gameData.paylines, 14)

  expect(scoreLine(cells, gameData.paytable)).toEqual({
    symbol: 'H4', count: 4, pay: 60, positions: [[0, 0], [1, 1], [2, 0], [3, 1]],
  })
})

// Created by AA-017.
test('all misses share one empty result', () => {
  const miss = scoreMiddleRow('A', 'A', 'K', 'Q', 'J')
  expect(miss).toEqual({ symbol: null, count: 0, pay: 0, positions: [] })
  expect(scoreMiddleRow('SC', 'SC', 'SC', 'K', 'J')).toBe(miss)
  expect(scoreLine([], gameData.paytable)).toBe(miss)
})

// Created by AA-018.
test('four wilds pay 500 once even though they can complete five Tens', () => {
  expect(scoreMiddleRow('WD', 'WD', 'WD', 'WD', 'TEN')).toEqual({
    symbol: 'WD', count: 4, pay: 500, positions: [[0, 1], [1, 1], [2, 1], [3, 1]],
  })
})

// Created by AA-018.
test('a tie pays ten once and highlights all three Aces', () => {
  expect(scoreMiddleRow('WD', 'WD', 'A', 'K', 'J')).toEqual({
    symbol: 'A', count: 3, pay: 10, positions: [[0, 1], [1, 1], [2, 1]],
  })
})

// Created by AA-018.
test('a single Angler followed by a scatter cannot reach the Aces', () => {
  expect(scoreMiddleRow('WD', 'SC', 'A', 'A', 'A')).toEqual({
    symbol: null, count: 0, pay: 0, positions: [],
  })
})

// Created by AA-018.
test('a scatter ends the line but preserves a paying wild pair', () => {
  expect(scoreMiddleRow('WD', 'WD', 'SC', 'A', 'A')).toEqual({
    symbol: 'WD', count: 2, pay: 10, positions: [[0, 1], [1, 1]],
  })
})

// Created by AA-018.
test('a substituted run stops at a scatter even when the same symbol returns', () => {
  expect(scoreMiddleRow('H1', 'WD', 'SC', 'H1', 'H1')).toEqual({
    symbol: 'H1', count: 2, pay: 5, positions: [[0, 1], [1, 1]],
  })
})

// Created by AA-018.
test('four Octopuses pay 200 instead of the 100 for three wilds', () => {
  expect(scoreMiddleRow('WD', 'WD', 'WD', 'H1', 'K')).toEqual({
    symbol: 'H1', count: 4, pay: 200, positions: [[0, 1], [1, 1], [2, 1], [3, 1]],
  })
})

// Created by AA-018.
test('five wilds pay as wilds when there is no other symbol', () => {
  expect(scoreMiddleRow('WD', 'WD', 'WD', 'WD', 'WD')).toEqual({
    symbol: 'WD', count: 5, pay: 2_000, positions: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1]],
  })
})

// Created by AA-018.
test('the Angler on reel two completes line 16 without changing the traced cells', () => {
  const window = buildWindow(gameData.reelSets.base, [34, 14, 21, 35, 36])
  const cells = tracePayline(window, gameData.paylines, 16)
  const original = structuredClone(cells)

  expect(scoreLine(cells, gameData.paytable)).toEqual({
    symbol: 'A', count: 3, pay: 10, positions: [[0, 1], [1, 1], [2, 0]],
  })
  expect(cells).toEqual(original)
})
