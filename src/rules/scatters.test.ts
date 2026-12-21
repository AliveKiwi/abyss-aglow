import { expect, test } from 'vitest'
import { scoreScatters } from './scatters'
import { scoreWindow } from './score-window'

/** Created by AA-020. */
function scatterWindow(rows: readonly (number | null)[]) {
  // Callback created by AA-020.
  return ['A', 'K', 'Q', 'J', 'TEN'].map((symbol, reel) =>
    // Callback created by AA-020.
    [0, 1, 2].map(row => row === rows[reel] ? 'SC' : symbol),
  )
}

// Created by AA-020.
test.each([
  { count: 0, rows: [null, null, null, null, null], positions: [] },
  { count: 1, rows: [null, null, null, null, 2], positions: [[4, 2]] },
  { count: 2, rows: [0, null, 2, null, null], positions: [[0, 0], [2, 2]] },
])('a wild with $count scatters adds no scatter position or award', ({ rows, positions }) => {
  const window = scatterWindow(rows)
  window[1][1] = 'WD'

  expect(scoreScatters(window)).toEqual({
    scatterPositions: positions,
    scatter: null,
    freeSpinsAwarded: 0,
  })
})

// Created by AA-020.
test.each([
  {
    rows: [0, null, 2, 1, null],
    positions: [[0, 0], [2, 2], [3, 1]],
    count: 3, payTotalBets: 2, pay: 40, freeSpinsAwarded: 10,
  },
  {
    rows: [0, 1, 2, 1, null],
    positions: [[0, 0], [1, 1], [2, 2], [3, 1]],
    count: 4, payTotalBets: 10, pay: 200, freeSpinsAwarded: 15,
  },
  {
    rows: [0, 1, 2, 1, 2],
    positions: [[0, 0], [1, 1], [2, 2], [3, 1], [4, 2]],
    count: 5, payTotalBets: 50, pay: 1_000, freeSpinsAwarded: 25,
  },
])('$count scatters anywhere pay $pay credits once and award $freeSpinsAwarded spins', ({
  rows, positions, count, payTotalBets, pay, freeSpinsAwarded,
}) => {
  expect(scoreScatters(scatterWindow(rows))).toEqual({
    scatterPositions: positions,
    scatter: { count, positions, payTotalBets, pay },
    freeSpinsAwarded,
  })
})

// Created by AA-020.
test('five scatters along the middle payline earn only the scatter award', () => {
  const window = scatterWindow([1, 1, 1, 1, 1])

  expect(scoreWindow(window)).toMatchObject({ lineWins: [], lineCredits: 0 })
  expect(scoreScatters(window).scatter?.pay).toBe(1_000)
})
