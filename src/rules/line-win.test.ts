import { expect, test } from 'vitest'
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { scoreLine } from './line-win'
import { tracePayline } from './paylines'

function scoreMiddleRow(...symbols: string[]) {
  const cells = symbols.map((symbol, reel) => ({
    symbol,
    position: [reel, 1] as const,
  }))
  return scoreLine(cells, gameData.paytable)
}

test('two Octopuses from reel one pay five line credits', () => {
  expect(scoreMiddleRow('H1', 'H1', 'K', 'Q', 'J')).toEqual({
    symbol: 'H1', count: 2, pay: 5, positions: [[0, 1], [1, 1]],
  })
})

test('two Aces from reel one pay zero', () => {
  expect(scoreMiddleRow('A', 'A', 'K', 'Q', 'J').pay).toBe(0)
})

test('four Turtles starting on reel two pay zero', () => {
  expect(scoreMiddleRow('K', 'H3', 'H3', 'H3', 'H3').pay).toBe(0)
})

test('an Ace after a gap does not extend the three-Ace run', () => {
  expect(scoreMiddleRow('A', 'A', 'A', 'K', 'A')).toEqual({
    symbol: 'A', count: 3, pay: 10, positions: [[0, 1], [1, 1], [2, 1]],
  })
})

test('a five-reel match uses the full paytable entry', () => {
  expect(scoreMiddleRow('H2', 'H2', 'H2', 'H2', 'H2').pay).toBe(500)
})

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

test('all misses share one empty result', () => {
  const miss = scoreMiddleRow('A', 'A', 'K', 'Q', 'J')
  expect(miss).toEqual({ symbol: null, count: 0, pay: 0, positions: [] })
  expect(scoreMiddleRow('SC', 'SC', 'SC', 'K', 'J')).toBe(miss)
  expect(scoreLine([], gameData.paytable)).toBe(miss)
})
