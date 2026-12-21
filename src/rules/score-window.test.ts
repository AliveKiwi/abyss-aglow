import { expect, test } from 'vitest'
import { baseStops } from '../../tests/fixtures/base-stops'
import vectors from '../../tests/fixtures/test-vectors.json' with { type: 'json' }
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { scoreWindow } from './score-window'
import { buildWindow } from './window'

/** Created by AA-019. Modified by AA-029. */
function baseWindow(id: string) {
  return buildWindow(gameData.reelSets.base, baseStops(id))
}

// Created by AA-021.
test('the handoff supplies all 24 window examples', () => {
  expect(vectors.windowEvaluation).toHaveLength(24)
})

// Created by AA-021.
test.each(vectors.windowEvaluation)('Window %$ — $description', ({ window, expect: expected }) => {
  const input = structuredClone(window)
  const { lineCredits, wildPositions, scatterPositions, ...evaluation } = scoreWindow(input)

  expect(input).toStrictEqual(window)
  expect(evaluation).toStrictEqual(expected)
  // Callback created by AA-021.
  expect(lineCredits).toBe(expected.lineWins.reduce((sum, win) => sum + win.pay, 0))
  expect(wildPositions).toHaveLength(expected.wildCount)
  if (expected.scatter) expect(scatterPositions).toEqual(expected.scatter.positions)
})

// Created by AA-021.
test('unpaid wilds and scatters stay in reel and row order', () => {
  const window = [
    ['SC', 'A', 'J'],
    ['K', 'Q', 'SC'],
    ['WD', 'TEN', 'WD'],
    ['WD', 'H2', 'H3'],
    ['K', 'WD', 'A'],
  ]

  expect(scoreWindow(window)).toMatchObject({
    wildPositions: [[2, 0], [2, 2], [3, 0], [4, 1]],
    wildCount: 4,
    scatterPositions: [[0, 0], [1, 2]],
    scatter: null,
    totalWin: 0,
  })
})

// Created by AA-019.
test('seven winning lines add up to 55 credits', () => {
  const { lineWins, lineCredits } = scoreWindow(baseWindow('base_win_medium'))

  // Callback created by AA-019.
  expect(lineWins.map(win => [win.line, win.pay])).toEqual([
    [1, 5], [4, 5], [7, 5], [10, 25], [12, 5], [17, 5], [20, 5],
  ])
  expect(lineCredits).toBe(55)
})

// Created by AA-019. Modified by AA-021.
test('a clean loss has no winning lines and pays zero', () => {
  expect(scoreWindow(baseWindow('base_no_win'))).toStrictEqual({
    lineWins: [], lineCredits: 0,
    scatterPositions: [], scatter: null, freeSpinsAwarded: 0,
    wildPositions: [], wildCount: 0, totalWin: 0,
  })
})

// Created by AA-019.
test('line 10 keeps the wild in the four winning Queen positions', () => {
  const { lineWins } = scoreWindow(baseWindow('base_win_medium'))

  expect(lineWins).toContainEqual({
    line: 10, symbol: 'Q', count: 4, pay: 25, positions: [[0, 1], [1, 2], [2, 1], [3, 0]],
  })
})

// Created by AA-019. Modified by AA-021.
test('lines 1, 16 and 17 each pay for the same two Octopuses', () => {
  const pair = vectors.windowEvaluation.find(
    // Callback created by AA-019.
    example => example.description === 'H1 pays from 2 of a kind',
  )!

  expect(scoreWindow(pair.window)).toStrictEqual({
    ...pair.expect, lineCredits: 15, scatterPositions: [], wildPositions: [],
  })
})
