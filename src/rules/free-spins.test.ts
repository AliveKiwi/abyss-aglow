import { expect, test } from 'vitest'
import { baseStops } from '../../tests/fixtures/base-stops'
import qa from '../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { resolveFreeSpin, startFreeSpins } from './free-spins'
import { resolvePaidSpin } from './paid-spin'

const baseStrips = gameData.reelSets.base

// Created by AA-031.
test.each([
  { stops: baseStops('base_trigger_4'), scatters: 4, wilds: 1, lineBet: 10, awarded: 15 },
  { stops: [39, 44, 18, 28, 3], scatters: 3, wilds: 2, lineBet: 5, awarded: 10 },
  { stops: [46, 28, 18, 28, 3], scatters: 5, wilds: 0, lineBet: 10, awarded: 25 },
])('$scatters scatters start $awarded free spins at ×1 regardless of paid wilds', ({
  stops, scatters, wilds, lineBet, awarded,
}) => {
  const spin = resolvePaidSpin(stops, baseStrips)
  expect(spin).toMatchObject({ scatter: { count: scatters }, wildsInView: wilds })

  expect(startFreeSpins(spin, lineBet)).toStrictEqual({
    lineBet,
    freeSpins: { awarded, played: 0, remaining: awarded, multiplier: 1, featureWin: 0 },
  })
})

// Created by AA-031.
test('two scatters and an Angler leave the paid round without free spins', () => {
  const spin = resolvePaidSpin(baseStops('base_win_medium'), baseStrips)
  expect(spin.scatterPositions).toHaveLength(2)
  expect(spin.wildsInView).toBe(1)

  expect(startFreeSpins(spin, 5)).toStrictEqual({ lineBet: 5, freeSpins: null })
})

// Callback created by AA-032.
const quiet = qa.scenarios.find(scenario => scenario.id === 'free_no_win_no_wild')!

// Created by AA-032.
test('the first quiet free spin uses the free strips and leaves nine spins at the original bet', () => {
  const trigger = resolvePaidSpin(baseStops('base_trigger_3'), baseStrips)
  const initial = startFreeSpins(trigger, 10)

  const { spin, next } = resolveFreeSpin(quiet.stops, initial)

  expect(spin.win).toBe(0)
  expect(spin.window).toStrictEqual([
    ['H4', 'TEN', 'J'],
    ['J', 'H1', 'Q'],
    ['K', 'J', 'Q'],
    ['A', 'TEN', 'H1'],
    ['TEN', 'Q', 'J'],
  ])
  expect(spin).toMatchObject({
    type: 'free', index: 1, stops: quiet.stops, multiplier: 1,
    wildsInView: 0, wildPositions: [], scatterPositions: [],
    lineWins: [], scatter: null, freeSpinsAwarded: 0, freeSpinsRemaining: 9,
  })
  expect(next).toStrictEqual({
    lineBet: 10,
    freeSpins: { awarded: 10, played: 1, remaining: 9, multiplier: 1, featureWin: 0 },
  })
  expect(initial.freeSpins).toMatchObject({ played: 0, remaining: 10 })
})

// Created by AA-032.
test('a later quiet spin keeps the earned multiplier and earlier winnings', () => {
  const state = {
    lineBet: 5,
    freeSpins: { awarded: 15, played: 3, remaining: 12, multiplier: 4, featureWin: 100 },
  }

  const { spin, next } = resolveFreeSpin(quiet.stops, state)

  expect(spin).toMatchObject({ index: 4, win: 0, multiplier: 4, freeSpinsRemaining: 11 })
  expect(next).toStrictEqual({
    lineBet: 5,
    freeSpins: { awarded: 15, played: 4, remaining: 11, multiplier: 4, featureWin: 100 },
  })
})

// Created by AA-032.
test('a quiet final spin leaves zero remaining and cannot be followed by an extra spin', () => {
  const { next } = resolveFreeSpin(quiet.stops, {
    lineBet: 10,
    freeSpins: { awarded: 10, played: 9, remaining: 1, multiplier: 1, featureWin: 0 },
  })

  expect(next.freeSpins).toMatchObject({ played: 10, remaining: 0 })
  // Callback created by AA-032.
  expect(() => resolveFreeSpin(quiet.stops, next)).toThrow(RangeError)
})

// Created by AA-032.
test('a paid round without a trigger has no free spin to play', () => {
  const state = { lineBet: 10, freeSpins: null }

  // Callback created by AA-032.
  expect(() => resolveFreeSpin(quiet.stops, state)).toThrow(RangeError)
})
