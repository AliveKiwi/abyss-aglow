import { expect, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import { createTurbo } from '../controls/turbo'
import { createMotionClock } from '../motion/clock'
import { createReelMotion, startAt } from './start'
import { planStops } from './stop'

// Created by AA-066.
test.each([
  [false, 0, 100, [900, 1200, 1500, 1800, 2100]],
  [true, 0, 100, [320, 430, 540, 650, 760]],
  [true, 1000, 100, [560, 670, 780, 890, 1000]],
  [true, 1000, 700, [700, 810, 920, 1030, 1140]],
  [false, 2500, 100, [1300, 1600, 1900, 2200, 2500]],
] as const)('quick=%s, minimum %i ms and reply at %i ms', (quick, minSpinTimeMs, at, expected) => {
  const plan = planStops(exampleSpin('base_no_win').spin, at, 'base', { quick, minSpinTimeMs })
  // Callback created by AA-066.
  expect(plan.map(stop => stop.impact)).toEqual(expected)
})

// Created by AA-066.
test('Turbo skips pullback and gives each reel its own impact sound', async () => {
  expect(startAt(0, 55, true)!.distance).toBeGreaterThan(0)
  const play = vi.fn()
  const clock = createMotionClock()
  const motion = createReelMotion(clock, await setupWindow(), { play })
  motion.start({ quick: true, minSpinTimeMs: 0 })
  const done = motion.finish(exampleSpin('base_no_win').spin)
  clock.advance(319)
  for (let i = 1; i <= 5; i++) {
    expect(play).toHaveBeenCalledTimes(2 + i - 1)
    clock.advance(1)
    expect(play).toHaveBeenLastCalledWith('reel_stop_' + i)
    clock.advance(109)
  }
  clock.advance(81)
  await done
})

// Created by AA-066.
test.each([
  ['base_tease_12', [320, 430, 2040, 3650, 5260]],
  ['base_tease_15', [320, 430, 540, 650, 760]],
] as const)('Turbo preserves the Scatter rule for %s', (id, expected) => {
  const plan = planStops(exampleSpin(id).spin, 0, 'base', { quick: true, minSpinTimeMs: 0 })
  // Callback created by AA-066.
  expect(plan.map(stop => stop.impact)).toEqual(expected)
})

// Created by AA-066.
test('Turbo remembers the choice but a disabled session hides and ignores it', () => {
  /** Created by AA-066. */
  function makeButton() {
    return Object.assign(new EventTarget(), {
      hidden: true, disabled: false, ariaLabel: '', ariaPressed: '',
    })
  }
  const button = makeButton()
  const data = new Map<string, string>()
  const memory = { getItem: data.get.bind(data), setItem: data.set.bind(data) }
  const turbo = createTurbo(button, true, memory)
  expect(button.hidden).toBe(false)
  expect(button.ariaLabel).toBe('Turbo')
  expect(turbo.active).toBe(false)
  button.dispatchEvent(new Event('click'))
  expect(button.ariaPressed).toBe('true')
  expect(turbo.active).toBe(true)
  turbo.setLocked(true)
  expect(button.disabled).toBe(true)
  button.dispatchEvent(new Event('click'))
  expect(turbo.active).toBe(true)
  const next = makeButton()
  expect(createTurbo(next, true, memory).active).toBe(true)
  const forbidden = makeButton()
  const off = createTurbo(forbidden, false, memory)
  expect(forbidden.hidden).toBe(true)
  forbidden.dispatchEvent(new Event('click'))
  expect(off.active).toBe(false)
  expect(hasPublicFile('/assets/art/ui/icons/icon_turbo.png')).toBe(true)
})

// Created by AA-066.
test('a frame crossing two Turbo impacts keeps both cues in order and never replays them', async () => {
  const play = vi.fn()
  const clock = createMotionClock()
  const motion = createReelMotion(clock, await setupWindow(), { play })
  motion.start({ quick: true, minSpinTimeMs: 0 })
  const done = motion.finish(exampleSpin('base_no_win').spin)
  clock.advance(450)
  expect(play.mock.calls.slice(2)).toEqual([['reel_stop_1'], ['reel_stop_2']])
  clock.advance(500)
  await done
  expect(play.mock.calls.slice(4)).toEqual([['reel_stop_3'], ['reel_stop_4'], ['reel_stop_5']])
})
