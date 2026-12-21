import { expect, test } from 'vitest'
import { baseStops } from '../../tests/fixtures/base-stops'
import vectors from '../../tests/fixtures/test-vectors.json' with { type: 'json' }
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { resolveFreeSpin, startFreeSpins } from './free-spins'
import { resolvePaidSpin } from './paid-spin'

// Created by AA-036.
test.each([
  { round: 6, triggerWin: 55, featureWin: 0 },
  { round: 1, triggerWin: 55, featureWin: 1_750 },
  { round: 2, triggerWin: 55, featureWin: 2_660 },
  { round: 3, triggerWin: 200, featureWin: 1_405 },
])('round $round keeps the $triggerWin-credit trigger separate from $featureWin free credits', ({
  round, triggerWin, featureWin,
}) => {
  const { baseStops, freeSpinStops, expect: expected } = vectors.rounds[round - 1]
  const paid = resolvePaidSpin(baseStops, gameData.reelSets.base)
  expect(paid.win).toBe(triggerWin)

  let state = startFreeSpins(paid, 5)
  for (const stops of freeSpinStops) {
    const { next } = resolveFreeSpin(stops, state)
    expect(next.totalWin - next.freeSpins.featureWin).toBe(triggerWin)
    state = next
  }

  expect(state).toMatchObject({
    totalWin: expected.totalWin,
    freeSpins: { played: expected.freeSpinsPlayed, remaining: 0, featureWin },
  })
})

// Created by AA-036.
test('each win increases both credit totals once, including a retrigger', () => {
  const paid = resolvePaidSpin(baseStops('base_trigger_3'), gameData.reelSets.base)
  const start = startFreeSpins(paid, 5)
  const aces = resolveFreeSpin([39, 37, 16, 24, 3], start)
  const retrigger = resolveFreeSpin([21, 11, 20, 6, 15], aces.next)

  expect(start).toMatchObject({ totalWin: 40, freeSpins: { featureWin: 0 } })
  expect(aces.spin.win).toBe(30)
  expect(aces.next).toMatchObject({ totalWin: 70, freeSpins: { featureWin: 30 } })
  expect(retrigger.spin.win).toBe(120)
  expect(retrigger.next).toMatchObject({
    totalWin: 190,
    freeSpins: { featureWin: 150, remaining: 18 },
  })
})
