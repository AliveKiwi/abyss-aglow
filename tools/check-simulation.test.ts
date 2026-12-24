import { expect, test } from 'vitest'
import { checkSimulation } from './check-simulation'

// Two billion credits staked. The three prizes add to 1,921,200,000 credits.
const example = {
  rounds: 100_000_000,
  rtp: 0.9606,
  baseLineRtp: 0.6177,
  baseScatterRtp: 0.0173,
  freeSpinRtp: 0.3256,
  hitRate: 0.3023,
  triggerRate: 1 / 139.7,
}

// Created by AA-122.
test('a plausible total cannot make a short run pass', () => {
  const result = checkSimulation({ ...example, rounds: 99_999_999 })
  expect(result.samplePassed).toBe(false)
  expect(result.returnPassed).toBe(true)
})

// Created by AA-122.
test.each([
  [1_918_399_995, false],
  [1_918_400_000, true],
  [1_924_000_000, true],
  [1_924_000_005, false],
] as const)('checks %i credits against both inclusive limits before rounding', (win, passed) => {
  const result = checkSimulation({ ...example, rtp: win / 2_000_000_000 })
  expect(result.samplePassed).toBe(true)
  expect(result.returnPassed).toBe(passed)
})

// Created by AA-122.
test('moving 20 million credits from the bonus to lines needs review even at 96.06%', () => {
  const result = checkSimulation({ ...example, baseLineRtp: 0.6277, freeSpinRtp: 0.3156 })
  expect(result.returnPassed).toBe(true)
  expect(result.review).toEqual(['baseLineRtp', 'freeSpinRtp'])
})

// Created by AA-122.
test('checks the scatter return, hit rate and trigger frequency separately', () => {
  const result = checkSimulation({
    ...example, baseScatterRtp: 0.0073, hitRate: 0.2023, triggerRate: 1 / 160,
  })
  expect(result.review).toEqual(['baseScatterRtp', 'hitRate', 'triggerRate'])
})

// Created by AA-122.
test('accepts ordinary variation from rounded comparison targets', () => {
  expect(checkSimulation(example).review).toEqual([])
})

// Created by AA-122.
test('a missing result or a run without triggers cannot slip through comparisons', () => {
  const result = checkSimulation({ ...example, rtp: NaN, hitRate: NaN, triggerRate: 0 })
  expect(result.returnPassed).toBe(false)
  expect(result.review).toEqual(['hitRate', 'triggerRate'])
})

// Created by AA-122.
test('shows signed percentage-point differences and trigger spacing in paid rounds', () => {
  const result = checkSimulation({ ...example, triggerRate: 1 / 140, hitRate: 0.3024 })
  expect(result.percentages).toEqual({
    rtp: { actual: 96.06, target: 96.06, difference: 0 },
    baseLineRtp: { actual: 61.77, target: 61.77, difference: 0 },
    baseScatterRtp: { actual: 1.73, target: 1.73, difference: 0 },
    freeSpinRtp: { actual: 32.56, target: 32.57, difference: -0.01 },
    hitRate: { actual: 30.24, target: 30.23, difference: 0.01 },
  })
  expect(result.roundsPerTrigger).toEqual({ actual: 140, target: 139.7, difference: 0.3 })
})
