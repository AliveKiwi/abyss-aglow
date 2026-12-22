import { expect, test, vi } from 'vitest'
import { freeDraw } from '../../../tests/fixtures/free-spin'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from './start'
import { planStops } from './stop'

// Created by AA-065.
test.each([
  ['base_tease_12', [900, 1200, 3000, 4800, 6600]],
  ['base_tease_34', [900, 1200, 1500, 1800, 3600]],
  ['base_tease_15', [900, 1200, 1500, 1800, 2100]],
  ['base_trigger_3_early', [900, 1200, 3000, 4800, 6600]],
] as const)('%s extends only the columns after the second scatter', (scenario, expected) => {
  const plan = planStops(exampleSpin(scenario).spin, 0)
  // Callback created by AA-065.
  expect(plan.map(landing => landing.impact)).toEqual(expected)
})

// Created by AA-065.
test('the same rule works on 44-position free strips with scatters on 1 and 3', async () => {
  const stops = Array.from({ length: 5 }, freeDraw('free_tease'))
  // Callback created by AA-065.
  const window = math.reelSets.freeSpins.map((strip, reel) =>
    strip.concat(strip).slice(stops[reel], stops[reel] + 3))
  const view = await setupWindow('freeSpins')
  view.arrange('landscape')
  const clock = createMotionClock()
  const motion = createReelMotion(clock, view)
  motion.start()
  const done = motion.finish({ stops, window })
  clock.advance(1500)
  expect(view.glow.visible).toBe(true)
  expect(view.glow.x).toBe(1190)
  clock.advance(3790)
  await done
  expect(view.glow.visible).toBe(false)
})

// Created by AA-065.
test('the glow and faster strip follow one riser at a time and fade on impact', async () => {
  const fade = vi.fn()
  // Callback created by AA-065.
  const play = vi.fn((id: string) => id === 'reel_anticipation' ? fade : undefined)
  const view = await setupWindow()
  view.arrange('landscape')
  const clock = createMotionClock()
  const motion = createReelMotion(clock, view, { play })
  motion.start()
  const done = motion.finish(exampleSpin('base_tease_12').spin)
  clock.advance(1199)
  expect(view.glow.visible).toBe(false)
  clock.advance(1)
  expect(view.glow.visible).toBe(true)
  expect(view.glow.x).toBe(960)
  const y = view.strips[2].sprites[1].y
  const alpha = view.glow.alpha
  clock.advance(10)
  const delta = view.strips[2].sprites[1].y - y
  expect((delta + 230) % 230).toBeCloseTo(36.25)
  expect(view.glow.alpha).not.toBe(alpha)
  expect(view.strips[0].sprites[2].alpha).toBeLessThan(1)
  view.arrange('portrait')
  expect(view.glow.x).toBe(540)
  expect(view.glow.y).toBe(902)
  view.arrange('landscape')
  clock.advance(1790)
  expect(view.glow.x).toBe(1190)
  expect(fade).toHaveBeenCalledExactlyOnceWith(30)
  clock.advance(3790)
  await done
  expect(fade.mock.calls).toEqual([[30], [30], [30]])
  expect(view.glow.visible).toBe(false)
  expect(view.strips[0].sprites[2].alpha).toBe(1)
})
