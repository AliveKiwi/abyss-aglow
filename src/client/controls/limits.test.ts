import { expect, test, vi } from 'vitest'
import { createMotionClock } from '../motion/clock'
import { createAutoplay } from './autoplay'
import { limitAmount, reachedLimit } from './limits'

// Created by AA-098.
test('only wins strictly above two dollars stop', () => {
  for (const win of [199, 200, 201]) {
    expect(reachedLimit({ winAbove: 200 }, win, 500)).toBe(win === 201)
  }
})

// Created by AA-098.
test('only balances strictly below five dollars stop', () => {
  for (const balance of [499, 500, 501]) {
    expect(reachedLimit({ balanceBelow: 500 }, 200, balance)).toBe(balance === 499)
  }
})

// Created by AA-098.
test('zero is different from leaving an amount off', () => {
  expect(reachedLimit({}, 1, 0)).toBe(false)
  expect(reachedLimit({ winAbove: 0 }, 1, 0)).toBe(true)
  expect(reachedLimit({ winAbove: 0, balanceBelow: 0 }, 0, 0)).toBe(false)
})

// Created by AA-098.
test('the feature stop survives until the summary closes and cancels the next stake', () => {
  const clock = createMotionClock()
  const auto = createAutoplay(clock, true)
  const pay = vi.fn().mockReturnValue(true)
  auto.connect(pay, vi.fn())
  auto.update('idle')
  auto.start(10, { feature: true })
  auto.update('featurePending')
  auto.update('featureComplete')
  clock.advance(5000)
  expect(auto.active).toBe(true)
  expect(auto.remaining).toBe(9)
  auto.settled(200, 125100)
  clock.advance(350)
  expect(pay).toHaveBeenCalledTimes(1)
  expect(auto.active).toBe(false)
})

// Created by AA-098.
test('the panel distinguishes off, zero, fractional units and invalid amounts', () => {
  expect(limitAmount('', 2)).toBeUndefined()
  expect(limitAmount('0', 2)).toBe(0)
  expect(limitAmount('2.01', 2)).toBe(201)
  expect(limitAmount('2.1', 2)).toBe(210)
  expect(limitAmount('2.1', 0)).toBeNull()
  expect(limitAmount('-1', 2)).toBeNull()
})
