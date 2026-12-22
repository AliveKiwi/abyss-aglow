import { expect, test } from 'vitest'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { createMotionClock } from '../motion/clock'
import { createReelMotion, startAt } from './start'

// Created by AA-059.
test('one clock starts five columns at 0, 70, 140, 210 and 280 ms and keeps rolling', async () => {
  const clock = createMotionClock()
  const view = await setupWindow()
  view.arrange('landscape')
  const motion = createReelMotion(clock, view)
  // Callback created by AA-059.
  const started = () => view.strips.filter(strip => strip.layer.visible).length
  expect(started()).toBe(0)
  motion.start()
  expect(started()).toBe(1)
  for (let reel = 1; reel < 5; reel++) {
    clock.advance(69)
    expect(started()).toBe(reel)
    clock.advance(1)
    expect(started()).toBe(reel + 1)
  }
  clock.advance(5000)
  const sprite = view.strips[4].sprites[1]
  const y = sprite.y
  clock.advance(20)
  expect(sprite.y).not.toBe(y)
  motion.cancel()
  expect(started()).toBe(0)
})

// Created by AA-059.
test('each reel pulls up 16 pixels then accelerates to 2900 pixels per second', () => {
  expect(startAt(1, 69)).toBeUndefined()
  expect(startAt(1, 70)?.distance).toBe(0)
  expect(startAt(1, 180)?.distance).toBe(-16)
  expect(startAt(1, 270)?.speed).toBe(1450)
  expect(startAt(1, 360)).toEqual({ distance: 245, speed: 2900 })
  expect(startAt(1, 1360)?.distance).toBe(3145)
})
