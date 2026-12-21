import { expect, test } from 'vitest'
import { baseStops } from '../../tests/fixtures/base-stops'
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { startFreeSpins } from './free-spins'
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
