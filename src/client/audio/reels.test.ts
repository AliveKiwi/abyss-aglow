import { expect, test, vi } from 'vitest'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from '../reels/start'

// Created by AA-063.
test('a loss plays one rolling loop and one uncut thud per impact, even on slow frames', async () => {
  const clock = createMotionClock()
  const loopOff = vi.fn()
  const cutShort = vi.fn()
  const calls: string[] = []
  /** Created by AA-063. */
  function play(name: string) {
    calls.push(name)
    return name === 'reel_spin_loop' ? loopOff : cutShort
  }
  const view = await setupWindow()
  const motion = createReelMotion(clock, view, { play })
  motion.start()
  const done = motion.finish(exampleSpin('base_no_win').spin)
  clock.advance(899)
  expect(calls).toEqual(['ui_spin', 'reel_spin_loop'])
  clock.advance(1)
  expect(calls.at(-1)).toBe('reel_stop_1')
  clock.advance(1199)
  expect(loopOff).not.toHaveBeenCalled()
  expect(calls.slice(2)).toEqual(['reel_stop_1', 'reel_stop_2', 'reel_stop_3', 'reel_stop_4'])
  clock.advance(1)
  expect(loopOff).toHaveBeenCalledOnce()
  clock.advance(190)
  await done
  motion.cancel()
  expect(calls.slice(6)).toEqual(['reel_stop_5'])
  expect(loopOff).toHaveBeenCalledOnce()
  expect(cutShort).not.toHaveBeenCalled()
})

// Created by AA-063.
test('a rejected spin stops the loop without inventing impacts', async () => {
  const stop = vi.fn()
  // Callback created by AA-063.
  const play = vi.fn(() => stop)
  const motion = createReelMotion(createMotionClock(), await setupWindow(), { play })
  motion.start()
  motion.cancel()
  expect(play).toHaveBeenCalledTimes(2)
  expect(stop).toHaveBeenCalledOnce()
})
