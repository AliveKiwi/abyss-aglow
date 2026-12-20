import { expect, test } from 'vitest'
import vectors from '../../tests/fixtures/test-vectors.json' with { type: 'json' }
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { buildWindow, readReel } from './window'

const strip = ['A', 'K', 'Q', 'J'] as const

test('the final stop wraps to the first and second symbols', () => {
  expect(readReel(strip, 3)).toEqual(['J', 'A', 'K'])
})

test('the first stop shows the first three symbols', () => {
  expect(readReel(strip, 0)).toEqual(['A', 'K', 'Q'])
})

test('only the bottom row wraps at the second-to-last stop', () => {
  expect(readReel(strip, 2)).toEqual(['Q', 'J', 'A'])
})

test.each([-1, strip.length, 1.5, NaN])('rejects an invalid top stop of %s', topStop => {
  expect(() => readReel(strip, topStop)).toThrow(RangeError)
})

test('an empty strip has no valid stop', () => {
  expect(() => readReel([], 0)).toThrow(RangeError)
})

const { base: baseStrips, freeSpins: freeStrips } = gameData.reelSets
const baseStops = [46, 3, 13, 47, 35]
const round = vectors.rounds.find(example => example.baseStops.join() === baseStops.join())!

test('the base window has scatters on reels 1, 3 and 5', () => {
  const window = buildWindow(baseStrips, baseStops)

  expect(window).toEqual(round.expect.spins[0].window)
  expect(window.map(reel => reel[0])).toEqual(['SC', 'H2', 'SC', 'A', 'SC'])
})

test('the first free spin in the same round uses the free strips', () => {
  const window = buildWindow(freeStrips, round.freeSpinStops[0])

  expect(window).toEqual(round.expect.spins[1].window)
})

test('four strips and four matching stops cannot form a five-reel window', () => {
  expect(() => buildWindow(baseStrips.slice(0, 4), baseStops.slice(0, 4))).toThrow(RangeError)
})

test('a window requires exactly one stop per reel', () => {
  expect(() => buildWindow(baseStrips, baseStops.slice(0, 4))).toThrow(RangeError)
  expect(() => buildWindow(baseStrips, [...baseStops, 0])).toThrow(RangeError)
})
