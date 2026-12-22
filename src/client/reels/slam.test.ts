import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin, setupSpinControls } from '../../../tests/fixtures/spin-controls'
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from './start'
import type { ReelWindow } from './window'

/** Created by AA-067. */
function pictures(view: ReelWindow) {
  // Callback created by AA-067.
  return view.strips.map(strip => strip.sprites.slice(1, 4).map(
    // Callback created by AA-067.
    sprite => sprite.texture.label))
}

/** Created by AA-067. */
async function setup() {
  const view = await setupWindow()
  view.arrange('landscape')
  const clock = createMotionClock()
  const fade = vi.fn()
  // Callback created by AA-067.
  const play = vi.fn((id: string) => id === 'reel_anticipation' ? fade : undefined)
  const motion = createReelMotion(clock, view, { play })
  // Callback created by AA-067.
  const heard = () => play.mock.calls.slice(2).map(
    // Callback created by AA-067.
    call => call[0])
  return { view, clock, fade, motion, heard }
}

// Created by AA-067.
test('a second tap queues one stop without betting twice while the answer is in flight', async () => {
  const { view, clock, motion, heard } = await setup()
  const finish = vi.spyOn(motion, 'finish')
  const settings = { ...initReply.settings, minSpinTimeMs: 600 }
  const game = setupSpinControls({ ...initReply, settings }, motion)
  game.tap(1000)
  expect(game.button.ariaLabel).toBe('STOP')
  expect(game.button.disabled).toBe(false)
  clock.advance(100)
  game.tap(1100, 2)
  expect(game.button.disabled).toBe(true)
  game.space()
  clock.advance(700)
  expect(game.request).toHaveBeenCalledOnce()
  expect(game.changes).toEqual(['$1,249.00'])
  expect(game.paint).not.toHaveBeenCalled()
  const result = exampleSpin('base_tease_15')
  game.answer({ ...result, requestId: game.sent().requestId })
  // Callback created by AA-067.
  await vi.waitFor(() => expect(finish).toHaveBeenCalledOnce())
  clock.advance(119)
  expect(heard()).toEqual([])
  clock.advance(1)
  expect(pictures(view)).toEqual(result.spin.window)
  for (const strip of view.strips) expect(strip.sprites[1].y).toBeCloseTo(115 + 26)
  expect(heard()).toEqual(['reel_stop_all', 'scatter_land_1', 'wild_land', 'scatter_land_2'])
  clock.advance(189)
  expect(game.paint).not.toHaveBeenCalled()
  clock.advance(1)
  // Callback created by AA-067.
  await vi.waitFor(() => expect(game.paint).toHaveBeenCalledExactlyOnceWith(result.spin.window))
  expect(game.button.ariaLabel).toBe('Spin')
  expect(game.button.disabled).toBe(false)
  expect(game.request).toHaveBeenCalledOnce()
})

// Created by AA-067.
test('Space during anticipation fades the riser and lands only reels 3 through 5', async () => {
  const { view, clock, motion, fade, heard } = await setup()
  const game = setupSpinControls(initReply, motion)
  const finish = vi.spyOn(motion, 'finish')
  game.space()
  const result = exampleSpin('base_tease_12')
  game.answer({ ...result, requestId: game.sent().requestId })
  // Callback created by AA-067.
  await vi.waitFor(() => expect(finish).toHaveBeenCalledOnce())
  clock.advance(1600)
  expect(view.glow.visible).toBe(true)
  game.space()
  expect(view.glow.visible).toBe(false)
  expect(fade).toHaveBeenCalledExactlyOnceWith(30)
  clock.advance(120)
  expect(pictures(view)).toEqual(result.spin.window)
  expect(view.strips[1].sprites[1].y).toBeCloseTo(115)
  expect(view.strips[2].sprites[1].y).toBeCloseTo(141)
  expect(heard()).toEqual([
    'scatter_land_1', 'scatter_land_2', 'reel_anticipation', 'reel_stop_all', 'wild_land',
  ])
  clock.advance(190)
  // Callback created by AA-067.
  await vi.waitFor(() => expect(game.paint).toHaveBeenCalledExactlyOnceWith(result.spin.window))
  expect(game.request).toHaveBeenCalledOnce()
})

// Created by AA-067.
test('a forbidden slam leaves the five normal stops alone', async () => {
  const { clock, motion, heard } = await setup()
  const settings = { ...initReply.settings, slamStopAllowed: false }
  const game = setupSpinControls({ ...initReply, settings }, motion)
  const finish = vi.spyOn(motion, 'finish')
  game.tap(1000)
  expect(game.button.disabled).toBe(true)
  expect(game.button.ariaLabel).toBe('Spin')
  game.space()
  const result = exampleSpin('base_no_win')
  game.answer({ ...result, requestId: game.sent().requestId })
  // Callback created by AA-067.
  await vi.waitFor(() => expect(finish).toHaveBeenCalledOnce())
  clock.advance(500)
  game.tap(1500)
  clock.advance(399)
  expect(heard()).toEqual([])
  clock.advance(1391)
  expect(heard()).toEqual(['reel_stop_1', 'reel_stop_2', 'reel_stop_3', 'reel_stop_4', 'reel_stop_5'])
  // Callback created by AA-067.
  await vi.waitFor(() => expect(game.paint).toHaveBeenCalledExactlyOnceWith(result.spin.window))
  expect(game.request).toHaveBeenCalledOnce()
})

// Created by AA-067.
test.each([0, 1200])('a Turbo slam waits for a minimum of %i ms and ignores repeated stops', async min => {
  const { clock, motion, view, heard } = await setup()
  const { spin } = exampleSpin('base_no_win')
  motion.start({ quick: true, minSpinTimeMs: min })
  const done = motion.finish(spin)
  clock.advance(10)
  motion.slam()
  clock.advance(10)
  motion.slam()
  clock.advance(Math.max(10, min) + 119 - 20)
  expect(heard()).toEqual([])
  clock.advance(1)
  expect(heard()).toEqual(['reel_stop_all'])
  expect(pictures(view)).toEqual(spin.window)
  clock.advance(190)
  await done
  motion.cancel()
  motion.start()
  const again = motion.finish(spin)
  clock.advance(2290)
  await again
  expect(heard().at(-1)).toBe('reel_stop_5')
})

// Created by AA-067.
test('a sharp braking reel stays in place as the remaining impacts are brought together', async () => {
  const { clock, motion, view, heard } = await setup()
  motion.start()
  const { spin } = exampleSpin('base_no_win')
  const done = motion.finish(spin)
  clock.advance(850)
  const first = view.strips[0].sprites[1]
  const y = first.y
  expect(first.texture.label).toBe('Q')
  motion.slam()
  expect(first.y).toBeCloseTo(y)
  clock.advance(120)
  expect(heard()).toEqual(['reel_stop_all'])
  expect(pictures(view)).toEqual(spin.window)
  motion.slam()
  clock.advance(190)
  await done
  expect(heard()).toEqual(['reel_stop_all'])
})

// Created by AA-067.
test('Stop uses the large icon and the shared impact has both local formats', () => {
  expect(hasPublicFile('/assets/art/ui/icons/icon_stop_large.png')).toBe(true)
  const clip = clips.reel_stop_all
  expect(clip).toMatchObject({ bus: 'sfx', loop: false, volume: 0.8 })
  for (const path of [clip.ogg, clip.m4a]) expect(hasPublicFile(path), path).toBe(true)
})

// Created by AA-067.
test('a rejected request clears a queued stop without inventing a landing', async () => {
  const { motion, clock, heard } = await setup()
  const game = setupSpinControls(initReply, motion)
  game.space()
  game.space()
  game.answer({ error: { code: 'INVALID_BET' } })
  // Callback created by AA-067.
  await vi.waitFor(() => expect(game.button.disabled).toBe(false))
  clock.advance(3000)
  expect(game.button.ariaLabel).toBe('Spin')
  expect(game.changes).toEqual(['$1,249.00', '$1,250.00'])
  expect(game.paint).not.toHaveBeenCalled()
  expect(heard()).toEqual([])
})
