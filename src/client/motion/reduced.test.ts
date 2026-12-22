import { createBigWin } from '../wins/big-win'
import { startAt } from '../reels/start'
import { expect, test, vi } from 'vitest'
import { playTransition } from '../deep-dive/transition'
import { createMotionClock } from './clock'
import { motionChoice } from './reduced'

const feature = { awarded: 10, played: 0, remaining: 10, multiplier: 1, featureWin: 0 }

for (const [os, local] of [[false, false], [true, false], [false, true], [true, true]]) {
  for (const next of [feature, 'base'] as const) {
    const surface = next === 'base'
    // Created by AA-095.
    test(`${surface ? 'surface' : 'dive'} with OS ${os} and setting ${local} swaps once under cover`, async () => {
      const reduced = motionChoice({ matches: os }, { active: local })
      const clock = createMotionClock()
      const selectScene = vi.fn()
      const view = { clock, reduced, reels: { selectScene }, draw: vi.fn(), music: vi.fn(), play: vi.fn(), prepare: vi.fn() }
      const done = playTransition(view, next)
      const midpoint = os || local ? 150 : 800
      clock.advance(midpoint - 1)
      expect(selectScene).not.toHaveBeenCalled()
      clock.advance(1)
      expect(selectScene).toHaveBeenCalledExactlyOnceWith(surface ? 'base' : 'freeSpins')
      expect(view.draw.mock.lastCall?.[0]).toBe(1)
      clock.advance(os || local ? 150 : 1000)
      expect(view.draw.mock.lastCall?.[0]).toBe(0)
      await done
      clock.advance(1800)
      expect(selectScene).toHaveBeenCalledTimes(1)
      expect(view.play).toHaveBeenCalledExactlyOnceWith(surface ? 'fs_outro_surface' : 'fs_intro_dive')
      expect(view.music).toHaveBeenCalledExactlyOnceWith(surface ? 'mus_base_loop' : 'mus_freespins_loop')
    })
  }
}

// Created by AA-095.
test('reduced motion skips backwards travel and coin sprites but preserves the $20 count and cues', async () => {
  const choice = { active: false }
  const reduced = motionChoice({ matches: false }, choice)
  choice.active = true
  expect(reduced.active).toBe(true)
  expect(startAt(0, 55, reduced.active)!.distance).toBeGreaterThan(0)
  const clock = createMotionClock()
  const play = vi.fn()
  const button = Object.assign(new EventTarget(), { hidden: true, ariaLabel: '' })
  const coins = { width: 960, height: 540, frames: [], create: vi.fn(), amount: { x: 0, y: 0, scale: 1 }, reduced }
  const win = createBigWin(clock, play, { button, coins, draw: vi.fn(), setTitle: vi.fn(), close: vi.fn() })
  const show = vi.fn(String)
  const done = win(2000, 100, show)
  clock.advance(2000)
  expect(show).toHaveBeenLastCalledWith(1000, 'big')
  clock.advance(2000)
  expect(show).toHaveBeenLastCalledWith(2000, 'big')
  expect(coins.create).not.toHaveBeenCalled()
  expect(play).toHaveBeenCalledWith('bigwin_start')
  expect(play).toHaveBeenCalledWith('bigwin_end')
  clock.advance(3000)
  await done
})
