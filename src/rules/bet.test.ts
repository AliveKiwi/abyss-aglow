import { expect, test } from 'vitest'
import { totalStake } from './bet'

// Created by AA-013.
test.each([
  [1, 20],
  [2, 40],
  [3, 60],
  [4, 80],
  [5, 100],
  [10, 200],
  [15, 300],
  [20, 400],
  [25, 500],
  [50, 1_000],
  [100, 2_000],
  [150, 3_000],
  [200, 4_000],
  [250, 5_000],
  [500, 10_000],
])('a line bet of %i costs %i minor units across 20 lines', (lineBet, expected) => {
  expect(totalStake(lineBet)).toBe(expected)
})

// Created by AA-013.
test.each([-1, 0, 2.5, 6, 501])('rejects a line bet of %s', lineBet => {
  // Callback created by AA-013.
  expect(() => totalStake(lineBet)).toThrow(RangeError)
})
