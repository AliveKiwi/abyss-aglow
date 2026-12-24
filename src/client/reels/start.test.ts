import { expect, test, vi } from 'vitest'
import { anglerWin } from '../../../tests/fixtures/paid-spin'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { createMotionClock } from '../motion/clock'
import { createReelMotion, startAt } from './start'
import { landingAt, planStops } from './stop'

// Created by AA-118.
test('each frame can reuse the same position records across all five reels', () => {
  const start = { distance: 0, speed: 0 }
  const end = { top: 0, speed: 0 }
  const { spin } = anglerWin
  for (const [i, landing] of planStops(spin, 0, 'base').entries()) {
    expect(startAt(i, 500, false, start)).toBe(start)
    expect(start).toEqual(startAt(i, 500))
    expect(landingAt(landing, landing.settleAt, end)).toBe(end)
    expect(end).toEqual({ top: spin.stops[i], speed: 0 })
  }
})

// Created by AA-118.
test('an early server reply leaves the current picture alone until the next tick', async () => {
  const clock = createMotionClock()
  const view = await setupWindow()
  const motion = createReelMotion(clock, view)
  const roll = vi.spyOn(view.strips[0], 'roll')
  motion.start()
  const done = motion.finish(anglerWin.spin)
  expect(roll).toHaveBeenCalledOnce()
  clock.advance(16)
  expect(roll).toHaveBeenCalledTimes(2)
  clock.advance(5000)
  await done
})

// Created by AA-118.
test('one rotating window clips all rolling symbols and leaves the anticipation glow outside it', async () => {
  const clock = createMotionClock()
  const view = await setupWindow()
  view.arrange('landscape')
  const motion = createReelMotion(clock, view)
  const columns = view.strips[0].layer.parent!
  const mask = columns.mask
  expect(mask).toBeTruthy()
  expect(view.moving.visible).toBe(false)
  motion.start()
  clock.advance(300)
  expect(view.moving.visible).toBe(true)
  expect(view.glow.parent).toBe(view.moving)
  expect(columns).not.toBe(view.moving)
  for (const strip of view.strips) {
    expect(strip.layer.parent).toBe(columns)
    expect(strip.layer.mask).toBeFalsy()
  }
  expect(mask).toMatchObject({ width: 1150, height: 690 })
  view.arrange('portrait')
  expect(columns.mask).toBe(mask)
  expect(mask).toMatchObject({ width: 1040, height: 624 })
  motion.cancel()
  expect(view.moving.visible).toBe(false)
})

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
