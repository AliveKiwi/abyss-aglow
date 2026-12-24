import { expect, test, vi } from 'vitest'
import { anglerWin } from '../../../tests/fixtures/paid-spin'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from './start'
import { planStops } from './stop'

// Created by AA-061. Modified by AA-118.
test.each([100, 1250])('a reply at %i ms lands each real column before releasing the win', async reply => {
  const clock = createMotionClock()
  const view = await setupWindow()
  view.arrange('landscape')
  const motion = createReelMotion(clock, view)
  const { spin } = anglerWin
  motion.start()
  clock.advance(reply)
  for (const strip of view.strips) {
    if (strip.layer.visible) expect(strip.layer.parent!.mask).toBeTruthy()
  }
  const first = Math.max(900, reply)
  const done = vi.fn()
  const settled = motion.finish(spin).then(done)
  clock.advance(first - reply)
  for (const [reel, strip] of view.strips.entries()) {
    if (reel) clock.advance(110)
    // Callback created by AA-061.
    expect(strip.sprites.slice(1, 4).map(sprite => sprite.texture.label)).toEqual(spin.window[reel])
    expect(strip.sprites[1].y).toBeCloseTo(115 + 26)
    clock.advance(189)
    await Promise.resolve()
    expect(done).not.toHaveBeenCalled()
    clock.advance(1)
    expect(strip.sprites[1].y).toBeCloseTo(115)
    expect(strip.sprites[0].visible).toBe(false)
    expect(strip.sprites.at(-1)!.visible).toBe(false)
  }
  await settled
  expect(done).toHaveBeenCalledOnce()
})

// Created by AA-061.
test('the planned impacts wait for both the normal minimum and the reply', () => {
  // Callback created by AA-061.
  const times = (at: number) => planStops(anglerWin.spin, at).map(
    // Callback created by AA-061.
    landing => landing.impact)
  expect(times(100)).toEqual([900, 1200, 1500, 1800, 2100])
  expect(times(1250)).toEqual([1250, 1550, 1850, 2150, 2450])
})

// Created by AA-061.
test('an early reply leaves sharp pictures alone until the blurred approach', async () => {
  const clock = createMotionClock()
  const view = await setupWindow()
  view.arrange('landscape')
  const motion = createReelMotion(clock, view)
  motion.start()
  clock.advance(100)
  const first = view.strips[0].sprites[1]
  expect(first.texture.label).toBe('TEN')
  const done = motion.finish(anglerWin.spin)
  expect(first.texture.label).toBe('TEN')
  clock.advance(2190)
  await done
  expect(first.texture.label).toBe('H3')
})

// Created by AA-061.
test('a conflicting answer cannot produce a last-frame correction', () => {
  const spin = structuredClone(anglerWin.spin)
  spin.stops[0] = 0
  // Callback created by AA-061.
  expect(() => planStops(spin, 0)).toThrow('disagrees')
})
