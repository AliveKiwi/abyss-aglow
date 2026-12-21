import { expect, test } from 'vitest'
import qa from '../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { resolveFreeSpin, startFreeSpins } from './free-spins'
import { advanceMultiplier } from './multiplier'

// Callback created by AA-033.
const losingWild = qa.scenarios.find(scenario => scenario.id === 'free_wild_no_win')!
// Callback created by AA-033.
const quiet = qa.scenarios.find(scenario => scenario.id === 'free_no_win_no_wild')!

// Created by AA-033. Modified by AA-036.
test('a losing Angler raises the multiplier for this spin and the next quiet spin', () => {
  const initial = startFreeSpins({ type: 'base', win: 40, freeSpinsAwarded: 10 }, 5)
  const { spin, next } = resolveFreeSpin(losingWild.stops, initial)

  expect(spin).toMatchObject({
    wildPositions: [[2, 1]], lineWins: [], scatter: null, win: 0,
  })
  expect(spin).toMatchObject({ multiplierBefore: 1, multiplier: 2 })
  expect(next.freeSpins).toMatchObject({ played: 1, remaining: 9, multiplier: 2, featureWin: 0 })
  expect(initial.freeSpins?.multiplier).toBe(1)

  const second = resolveFreeSpin(quiet.stops, next)
  expect(second.spin).toMatchObject({
    wildsInView: 0, multiplierBefore: 2, multiplier: 2, win: 0,
  })
  expect(second.next.freeSpins).toMatchObject({ played: 2, remaining: 8, multiplier: 2, featureWin: 0 })
})

// Created by AA-033. Modified by AA-036.
test('two Anglers on a loss each add one to an earned multiplier', () => {
  const { spin, next } = resolveFreeSpin([21, 6, 9, 8, 0], {
    lineBet: 5,
    totalWin: 140,
    freeSpins: { awarded: 10, played: 3, remaining: 7, multiplier: 4, featureWin: 100 },
  })

  expect(spin).toMatchObject({ wildPositions: [[2, 1], [4, 0]], win: 0 })
  expect(spin).toMatchObject({ multiplierBefore: 4, multiplier: 6 })
  expect(next.freeSpins).toMatchObject({ multiplier: 6, featureWin: 100 })
})

// Created by AA-033.
test('with no wilds the meter reports the same number before and after', () => {
  expect(advanceMultiplier(14, 0)).toStrictEqual({ multiplierBefore: 14, multiplier: 14 })
})
