import { expect, test } from 'vitest'
import vectors from '../../../tests/fixtures/test-vectors.json' with { type: 'json' }
import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { drawStops } from './stops'

const { base, freeSpins } = gameData.reelSets
const round = vectors.rounds[0]
const reelSets = [
  { name: 'paid', strips: base, last: 49, stops: round.baseStops },
  { name: 'free', strips: freeSpins, last: 43, stops: round.freeSpinStops[0] },
]

// Created by AA-023.
test.each(reelSets)('$name spins draw once per reel and can reach both ends', ({ strips, last }) => {
  const bounds: number[] = []
  /** Created by AA-023. */
  function drawLast(maxExclusive: number) {
    bounds.push(maxExclusive)
    return maxExclusive - 1
  }

  const stops = drawStops(strips, drawLast)

  // Callback created by AA-023.
  expect(bounds).toEqual(strips.map(strip => strip.length))
  expect(stops).toEqual([last, last, last, last, last])
  // Callback created by AA-023.
  expect(drawStops(strips, () => 0)).toEqual([0, 0, 0, 0, 0])
})

// Created by AA-023.
test('each draw uses its own strip length in reel order', () => {
  // Callback created by AA-023.
  const strips = base.map((strip, index) => strip.slice(0, 3 + index))

  // Callback created by AA-023.
  expect(drawStops(strips, maxExclusive => maxExclusive - 1)).toEqual([2, 3, 4, 5, 6])
})

// Created by AA-023.
test.each(reelSets)('two identical $name spins still need ten separate draws', ({ strips, stops }) => {
  const script = [...stops, ...stops]
  let calls = 0
  /** Created by AA-023. */
  const draw = () => script[calls++]

  expect(drawStops(strips, draw)).toEqual(stops)
  expect(calls).toBe(5)
  expect(drawStops(strips, draw)).toEqual(stops)
  expect(calls).toBe(10)
})
