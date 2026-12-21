import { expect, test } from 'vitest'
import vectors from '../../tests/fixtures/test-vectors.json' with { type: 'json' }
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { resolvePaidSpin } from './paid-spin'

const baseStrips = gameData.reelSets.base

// Created by AA-022.
test('the handoff supplies all 30 paid spins', () => {
  expect(vectors.baseSpins).toHaveLength(30)
})

// Created by AA-022.
test.each(vectors.baseSpins)('Paid spin %$ — $description', ({ stops, expect: expected }) => {
  const { window, lineWins, scatter, freeSpinsAwarded, win, multiplier } =
    resolvePaidSpin(stops, baseStrips)

  expect({ window, lineWins, scatter, freeSpinsAwarded, win }).toStrictEqual(expected)
  expect(multiplier).toBe(1)
})

// Created by AA-022.
test('the paid trigger keeps its stops and visible symbols at multiplier one', () => {
  const stops = [13, 45, 11, 28, 33] as const
  const spin = resolvePaidSpin(stops, baseStrips)

  expect(spin).toMatchObject({
    type: 'base',
    stops,
    wildsInView: 1,
    wildPositions: [[1, 1]],
    scatterPositions: [[2, 2], [3, 0], [4, 2]],
    multiplier: 1,
    win: 55,
    freeSpinsAwarded: 10,
  })
  expect(spin.stops).not.toBe(stops)
})

// Created by AA-022.
test('the same stops can produce a different result on the supplied strips', () => {
  const stops = [0, 0, 0, 0, 0] as const
  // Callback created by AA-022.
  const strips = ['A', 'K', 'Q', 'J', 'TEN'].map(symbol => [symbol, symbol, symbol])

  expect(resolvePaidSpin(stops, baseStrips).win).toBe(10)
  expect(resolvePaidSpin(stops, strips)).toMatchObject({ window: strips, win: 0 })
})
