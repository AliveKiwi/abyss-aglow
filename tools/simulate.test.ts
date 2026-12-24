import { expect, test } from 'vitest'
import { baseStops } from '../tests/fixtures/base-stops'
import { freeStops } from '../tests/fixtures/free-spin'
import vectors from '../tests/fixtures/test-vectors.json' with { type: 'json' }
import { seededDraw, simulate } from './simulate'

type ScriptedRound = { baseStops: number[], freeSpinStops?: number[][] }

/** Created by AA-121. */
function playScript(...rounds: ScriptedRound[]) {
  const stops: number[] = []
  for (const { baseStops, freeSpinStops = [] } of rounds) {
    stops.push(...baseStops, ...freeSpinStops.flat())
  }
  let drawn = 0
  // Callback created by AA-121.
  const report = simulate(rounds.length, () => stops[drawn++])
  expect.soft(drawn).toBe(stops.length)
  return report
}

// Created by AA-121.
test('a loss and a Deep Dive return 85 credits on two paid stakes, even with ten free spins', () => {
  const quiet = freeStops('free_no_win_no_wild')
  const report = playScript(
    { baseStops: baseStops('base_no_win') },
    {
      baseStops: baseStops('base_trigger_with_lines'),
      freeSpinStops: [...Array(9).fill(quiet), freeStops('free_two_wilds_win')],
    },
  )
  expect(report).toStrictEqual({
    rounds: 2, stakeCredits: 40, freeSpinsPlayed: 10,
    baseLineCredits: 15, baseScatterCredits: 40, freeSpinCredits: 30, totalWinCredits: 85,
    hits: 1, triggers: 1,
    baseLineRtp: 0.375, baseScatterRtp: 1, freeSpinRtp: 0.75, rtp: 2.125,
    hitRate: 0.5, triggerRate: 0.5,
  })
})

// Created by AA-121.
test('a 10-credit prize on a 20-credit stake counts as a hit without a trigger', () => {
  expect(playScript({ baseStops: baseStops('base_win_below_bet') })).toMatchObject({
    baseLineCredits: 10, baseScatterCredits: 0, freeSpinCredits: 0,
    rtp: 0.5, hitRate: 1, triggerRate: 0,
  })
})

// Created by AA-121.
test.each(vectors.rounds)('one paid trigger covers the whole feature — $description', round => {
  const { spins, totalWin, freeSpinsPlayed } = round.expect
  expect(playScript(round)).toMatchObject({
    rounds: 1, stakeCredits: 20, hits: 1, triggers: 1, freeSpinsPlayed,
    freeSpinCredits: totalWin - spins[0].win, totalWinCredits: totalWin,
  })
})

// Created by AA-121.
test('the same seed repeats the whole report, including free spins', () => {
  const first = simulate(1_000, seededDraw(121))
  expect(first.triggers).toBeGreaterThan(0)
  expect(simulate(1_000, seededDraw(121))).toStrictEqual(first)
  expect(simulate(1_000, seededDraw(122))).not.toStrictEqual(first)
})

// Created by AA-121.
test('a seed outside the 32-bit range cannot silently repeat seed zero', () => {
  // Callback created by AA-121.
  expect(() => seededDraw(2 ** 32)).toThrow(RangeError)
})

// Created by AA-121.
test('an empty reel cannot provide a stop', () => {
  const draw = seededDraw(0)
  // Callback created by AA-121.
  expect(() => draw(0)).toThrow(RangeError)
})

// Created by AA-121.
test.each([0, -1, 1.5])('rejects %s rounds before calculating rates', rounds => {
  // Callback created by AA-121.
  expect(() => simulate(rounds, seededDraw(121))).toThrow(RangeError)
})

// Created by AA-122.
test('progress waits for the last free spin and includes a loss', () => {
  const { baseStops: trigger, freeSpinStops } = vectors.rounds[0]
  const stops = [...trigger, ...freeSpinStops.flat(), ...baseStops('base_no_win')]
  const progress: number[][] = []
  let drawn = 0
  // Callback created by AA-122.
  const draw = () => stops[drawn++]
  // Callback created by AA-122.
  simulate(2, draw, completed => progress.push([completed, drawn]))
  expect(progress).toEqual([[1, 55], [2, 60]])
})
