import { expect, test, vi } from 'vitest'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from './start'

// Created by AA-064.
test('scatter pitches count landings across a Wild and restart on the next spin', async () => {
  const play = vi.fn()
  const clock = createMotionClock()
  const motion = createReelMotion(clock, await setupWindow(), { play })
  for (let spin = 0; spin < 2; spin++) {
    motion.start()
    const done = motion.finish(exampleSpin('base_win_medium').spin)
    clock.advance(2290)
    await done
    motion.cancel()
    // Callback created by AA-064.
    expect(play.mock.calls.map(call => call[0])).toEqual([
      'ui_spin', 'reel_spin_loop', 'reel_stop_1', 'scatter_land_1',
      'reel_stop_3', 'wild_land', 'scatter_land_2',
    ])
    play.mockClear()
  }
})

// Created by AA-064.
test('a 450 ms Wild pulse leaves its neighbour still and restores its appearance', async () => {
  const view = await setupWindow()
  view.arrange('landscape')
  const clock = createMotionClock()
  const motion = createReelMotion(clock, view)
  const [, ten, wild] = view.strips[1].sprites
  const scale = wild.scale.x
  wild.alpha = 0.85
  wild.tint = 0xeeeeee
  motion.start()
  const done = motion.finish(exampleSpin('base_wild_substitutes').spin)
  clock.advance(1425)
  expect(wild.scale.x).toBeGreaterThan(scale)
  expect(ten.scale.x).toBe(scale)
  clock.advance(225)
  expect(wild.scale.x).toBeCloseTo(scale)
  expect(wild.alpha).toBeCloseTo(0.85)
  expect(wild.tint).toBe(0xeeeeee)
  clock.advance(640)
  await done
})

// Created by AA-064.
test('the last scatter can finish its 500 ms pulse on the settled pictures', async () => {
  const view = await setupWindow()
  view.arrange('landscape')
  const clock = createMotionClock()
  const motion = createReelMotion(clock, view)
  const last = view.sprites[9]
  const scale = last.scale.x
  motion.start()
  const done = motion.finish(exampleSpin('base_win_medium').spin)
  clock.advance(2290)
  await done
  motion.cancel()
  expect(last.scale.x).toBeGreaterThan(scale)
  view.arrange('portrait')
  clock.advance(310)
  expect(last.scale.x).toBeCloseTo(view.sprites[8].scale.x)
})
