import { expect, test } from 'vitest'
import { baseStops } from '../../tests/fixtures/base-stops'
import qa from '../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import vectors from '../../tests/fixtures/test-vectors.json' with { type: 'json' }
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { resolveFreeSpin, startFreeSpins } from './free-spins'
import { resolvePaidSpin } from './paid-spin'

const baseStrips = gameData.reelSets.base

// Created by AA-031. Modified by AA-036.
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
    totalWin: spin.win,
    freeSpins: { awarded, played: 0, remaining: awarded, multiplier: 1, featureWin: 0 },
  })
})

// Created by AA-031. Modified by AA-036.
test('two scatters and an Angler leave the paid round without free spins', () => {
  const spin = resolvePaidSpin(baseStops('base_win_medium'), baseStrips)
  expect(spin.scatterPositions).toHaveLength(2)
  expect(spin.wildsInView).toBe(1)

  expect(startFreeSpins(spin, 5)).toStrictEqual({ lineBet: 5, totalWin: 55, freeSpins: null })
})

// Callback created by AA-032.
const quiet = qa.scenarios.find(scenario => scenario.id === 'free_no_win_no_wild')!

// Created by AA-032. Modified by AA-036, AA-037.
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
    totalWin: 40,
    capped: false,
    complete: false,
    freeSpins: { awarded: 10, played: 1, remaining: 9, multiplier: 1, featureWin: 0 },
  })
  expect(initial.freeSpins).toMatchObject({ played: 0, remaining: 10 })
})

// Created by AA-032. Modified by AA-036, AA-037.
test('a later quiet spin keeps the earned multiplier and earlier winnings', () => {
  const state = {
    lineBet: 5,
    totalWin: 300,
    freeSpins: { awarded: 15, played: 3, remaining: 12, multiplier: 4, featureWin: 100 },
  }

  const { spin, next } = resolveFreeSpin(quiet.stops, state)

  expect(spin).toMatchObject({ index: 4, win: 0, multiplier: 4, freeSpinsRemaining: 11 })
  expect(next).toStrictEqual({
    lineBet: 5,
    totalWin: 300,
    capped: false,
    complete: false,
    freeSpins: { awarded: 15, played: 4, remaining: 11, multiplier: 4, featureWin: 100 },
  })
})

// Created by AA-032. Modified by AA-036, AA-037.
test('a quiet final spin leaves zero remaining and cannot be followed by an extra spin', () => {
  const { next } = resolveFreeSpin(quiet.stops, {
    lineBet: 10,
    totalWin: 40,
    freeSpins: { awarded: 10, played: 9, remaining: 1, multiplier: 1, featureWin: 0 },
  })

  expect(next).toMatchObject({ capped: false, complete: true, freeSpins: { played: 10, remaining: 0 } })
  // Callback created by AA-032.
  expect(() => resolveFreeSpin(quiet.stops, next)).toThrow(RangeError)
})

// Created by AA-032. Modified by AA-036.
test('a paid round without a trigger has no free spin to play', () => {
  const state = { lineBet: 10, totalWin: 0, freeSpins: null }

  // Callback created by AA-032.
  expect(() => resolveFreeSpin(quiet.stops, state)).toThrow(RangeError)
})

// Created by AA-034. Modified by AA-036.
test.each([
  {
    id: 'free_two_wilds_win', wilds: 2, multiplier: 3, line: 8, symbol: 'A',
    positions: [[0, 0], [1, 0], [2, 1]], pay: 10, multipliedPay: 30, cents: 150,
  },
  {
    id: 'free_three_wilds', wilds: 3, multiplier: 4, line: 11, symbol: 'J',
    positions: [[0, 1], [1, 0], [2, 1]], pay: 5, multipliedPay: 20, cents: 100,
  },
])('$id pays line $line at ×$multiplier on the current spin', ({
  id, wilds, multiplier, line, symbol, positions, pay, multipliedPay, cents,
}) => {
  // Callback created by AA-034.
  const { stops } = qa.scenarios.find(scenario => scenario.id === id)!
  const initial = startFreeSpins({ type: 'base', win: 40, freeSpinsAwarded: 10 }, 5)
  const { spin, next } = resolveFreeSpin(stops, initial)

  expect(spin).toMatchObject({ wildsInView: wilds, multiplierBefore: 1, multiplier, scatter: null })
  expect(next.freeSpins.multiplier).toBe(multiplier)
  expect(spin.win).toBe(multipliedPay)
  expect(spin.lineWins).toStrictEqual([{ line, symbol, count: 3, positions, pay, multipliedPay }])
  expect(spin.win * next.lineBet).toBe(cents)
})

const wildRetriggerStops = [41, 37, 16, 6, 15]

// Created by AA-034. Modified by AA-035, AA-036.
test('the new multiplier applies once to both Octopus lines and the scatter award', () => {
  const { spin } = resolveFreeSpin(wildRetriggerStops, {
    lineBet: 5,
    totalWin: 190,
    freeSpins: { awarded: 10, played: 1, remaining: 9, multiplier: 3, featureWin: 150 },
  })

  expect(spin).toMatchObject({ multiplierBefore: 3, wildsInView: 1, multiplier: 4 })
  expect(spin.lineWins).toMatchObject([
    { line: 6, symbol: 'H1', pay: 5, multipliedPay: 20 },
    { line: 11, symbol: 'H1', pay: 5, multipliedPay: 20 },
  ])
  expect(spin.scatter).toMatchObject({ count: 3, payTotalBets: 2, pay: 40, multipliedPay: 160 })
  expect(spin.win).toBe(200)
})

// Callback created by AA-035.
const threeScatters = qa.scenarios.find(scenario => scenario.id === 'free_retrigger')!
// Callback created by AA-035.
const fiveScatters = qa.scenarios.find(scenario => scenario.id === 'free_retrigger_5')!

// Created by AA-035. Modified by AA-036.
test.each([
  { count: 3, stops: threeScatters.stops, pay: 40, win: 120, extra: 10, awarded: 20 },
  { count: 4, stops: [28, 11, 20, 6, 15], pay: 200, win: 600, extra: 15, awarded: 25 },
  { count: 5, stops: fiveScatters.stops, pay: 1_000, win: 3_000, extra: 25, awarded: 35 },
])('$count scatters on the last spin add $extra spins and keep ×3', ({
  count, stops, pay, win, extra, awarded,
}) => {
  const { spin, next } = resolveFreeSpin(stops, {
    lineBet: 5,
    totalWin: 40,
    freeSpins: { awarded: 10, played: 9, remaining: 1, multiplier: 3, featureWin: 0 },
  })

  expect(spin).toMatchObject({
    index: 10, multiplierBefore: 3, multiplier: 3, freeSpinsAwarded: extra,
    scatter: { count, pay, multipliedPay: win }, win,
  })
  expect(spin.freeSpinsRemaining).toBe(extra)
  expect(next.freeSpins).toMatchObject({ awarded, played: 10, remaining: extra, multiplier: 3 })

  const following = resolveFreeSpin(quiet.stops, next)
  expect(following.spin).toMatchObject({
    index: 11, multiplierBefore: 3, freeSpinsRemaining: extra - 1,
  })
})

// Created by AA-035. Modified by AA-036.
test('consecutive retriggers keep unplayed spins and the Angler increase from the first one', () => {
  const initial = startFreeSpins({ type: 'base', win: 40, freeSpinsAwarded: 10 }, 5)
  const first = resolveFreeSpin(wildRetriggerStops, initial)
  expect(first.next.freeSpins).toMatchObject({ awarded: 20, played: 1, remaining: 19, multiplier: 2 })

  const second = resolveFreeSpin(fiveScatters.stops, first.next)
  expect(second.spin).toMatchObject({ multiplierBefore: 2, win: 2_000, freeSpinsRemaining: 43 })
  expect(second.next.freeSpins).toMatchObject({ awarded: 45, played: 2, remaining: 43, multiplier: 2 })
})

// Created by AA-038.
test('round 5 keeps all five scatter positions but cancels the 25 extra spins at the cap', () => {
  const round = vectors.rounds[4]
  const paid = resolvePaidSpin(round.baseStops, baseStrips)
  let before = startFreeSpins(paid, 5)
  for (const stops of round.freeSpinStops.slice(0, 6)) {
    before = resolveFreeSpin(stops, before).next
  }
  expect(before).toMatchObject({
    totalWin: 89_915,
    freeSpins: { awarded: 10, played: 6, remaining: 4, multiplier: 15, featureWin: 89_875 },
  })

  const { spin, next } = resolveFreeSpin(round.freeSpinStops[6], before)
  expect(spin.scatterPositions).toStrictEqual([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]])
  expect(spin.scatter).toStrictEqual(round.expect.spins[7].scatter)
  expect({ spin, next }).toMatchObject({
    spin: {
      index: 7, win: 10_085, uncappedWin: 15_000, capReached: true,
      freeSpinsAwarded: 0, freeSpinsRemaining: 0,
    },
    next: {
      totalWin: 100_000, capped: true, complete: true,
      freeSpins: { awarded: 10, played: 7, remaining: 0, multiplier: 15, featureWin: 99_960 },
    },
  })
  // Callback created by AA-038.
  expect(() => resolveFreeSpin(quiet.stops, next)).toThrow(RangeError)
})

// Created by AA-038.
test.each([
  { before: 84_995, extra: 25, awarded: 45, remaining: 28, capped: false },
  { before: 85_000, extra: 0, awarded: 20, remaining: 0, capped: true },
])('five scatters at ×15 add $extra turns when the round starts the spin at $before credits', ({
  before, extra, awarded, remaining, capped,
}) => {
  const { spin, next } = resolveFreeSpin(fiveScatters.stops, {
    lineBet: 5,
    totalWin: before,
    freeSpins: { awarded: 20, played: 16, remaining: 4, multiplier: 15, featureWin: before - 40 },
  })

  expect(spin).toMatchObject({ win: 15_000, freeSpinsAwarded: extra, freeSpinsRemaining: remaining })
  expect(next).toMatchObject({ capped, complete: capped, freeSpins: { awarded, played: 17, remaining } })
})
