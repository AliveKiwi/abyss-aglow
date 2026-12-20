import { expect, test } from 'vitest'
import { readReel } from './window'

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
