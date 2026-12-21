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

const fiveWilds = vectors.rounds[3]

// Created by AA-037.
test('the third five-wild screen keeps all eight lines but credits only the room left in the round', () => {
  const paid = resolvePaidSpin(fiveWilds.baseStops, gameData.reelSets.base)
  const [first, second, third] = fiveWilds.freeSpinStops
  const afterOne = resolveFreeSpin(first, startFreeSpins(paid, 5)).next
  const before = resolveFreeSpin(second, afterOne).next
  expect(before).toMatchObject({
    totalWin: 61_170,
    freeSpins: { remaining: 8, multiplier: 11, featureWin: 61_115 },
  })

  const { spin, next } = resolveFreeSpin(third, before)
  expect(spin.lineWins).toStrictEqual(fiveWilds.expect.spins[3].lineWins)
  expect(spin.win).toBe(38_830)
  expect(spin).toMatchObject({
    index: 3, multiplier: 16, uncappedWin: 57_520, capReached: true, freeSpinsRemaining: 0,
  })
  expect(next).toMatchObject({
    totalWin: 100_000, capped: true, complete: true,
    freeSpins: { awarded: 10, played: 3, remaining: 0, multiplier: 16, featureWin: 99_945 },
  })
  // Callback created by AA-037.
  expect(() => resolveFreeSpin(third, next)).toThrow(RangeError)
})

// Created by AA-037.
test.each([
  { before: 42_475, totalWin: 99_995, remaining: 7, capped: false },
  { before: 42_480, totalWin: 100_000, remaining: 0, capped: true },
])('a full 57,520-credit win leaves $remaining spins at $totalWin credits', ({
  before, totalWin, remaining, capped,
}) => {
  const { spin, next } = resolveFreeSpin(fiveWilds.freeSpinStops[2], {
    lineBet: 10,
    totalWin: before,
    freeSpins: { awarded: 10, played: 2, remaining: 8, multiplier: 11, featureWin: before - 55 },
  })

  expect(spin.win).toBe(57_520)
  expect(spin.freeSpinsRemaining).toBe(remaining)
  expect(next).toMatchObject({ totalWin, capped, complete: capped, freeSpins: { remaining } })
  if (capped) {
    expect(spin).toMatchObject({ capReached: true, uncappedWin: 57_520 })
  } else {
    expect(spin).not.toHaveProperty('capReached')
    expect(spin).not.toHaveProperty('uncappedWin')
  }
})
