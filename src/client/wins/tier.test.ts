import { expect, test } from 'vitest'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import { winTier } from './tier'

// Created by AA-070.
test.each([
  [0, 'none'],
  [1, 'small'],
  [99, 'small'],
  [100, 'medium'],
  [499, 'medium'],
  [500, 'large'],
  [1_975, 'large'],
  [1_999, 'large'],
  [2_000, 'big'],
  [4_999, 'big'],
  [5_000, 'mega'],
  [9_999, 'mega'],
  [10_000, 'epic'],
  [12_000, 'epic'],
])('%i cents on a 100-cent bet selects %s', (win, expected) => {
  expect(winTier(win, 100)).toBe(expected)
})

// Created by AA-070.
test('doubling the stake moves a 2,000-cent payout from 20× to 10×', () => {
  expect(winTier(2_000, 100)).toBe('big')
  expect(winTier(2_000, 200)).toBe('large')
})

// Created by AA-070.
test.each([
  ['base_win_below_bet', 'small'],
  ['base_win_medium', 'medium'],
  ['base_win_large', 'large'],
  ['base_win_19_75x', 'large'],
  ['base_win_20x', 'big'],
  ['base_big_win', 'big'],
  ['base_mega_win', 'mega'],
])('%s selects %s from the server payout and the whole stake', (scenario, expected) => {
  const { spin, round } = exampleSpin(scenario)
  expect(winTier(spin.win, round.totalBet)).toBe(expected)
})

// Created by AA-070.
test.each([
  [19.75, 100],
  [-1, 100],
  [100, 0],
  [100, 2.5],
])('rejects invalid win %s or total bet %s in minor units', (win, totalBet) => {
  // Callback created by AA-070.
  expect(() => winTier(win, totalBet)).toThrow(RangeError)
})
