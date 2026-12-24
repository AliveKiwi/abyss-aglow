import { expect, test, vi } from 'vitest'
import { createMotionClock } from './clock'

// Created by AA-118.
test('reusing a motion after cancellation does not carry over a frame or an old stop handle', () => {
  const clock = createMotionClock()
  const roll = vi.fn()
  // Callback created by AA-118.
  const switchReel = clock.onFrame(() => {
    switchReel()
    stopOld()
    clock.onFrame(roll)
  })
  const stopOld = clock.onFrame(roll)
  clock.advance(17)
  expect(roll).not.toHaveBeenCalled()
  stopOld()
  clock.advance(16)
  expect(roll).toHaveBeenCalledExactlyOnceWith(16)
})

// Created by AA-057.
test('the Angler releases one orb even when a frame skips over 300 ms', () => {
  const clock = createMotionClock()
  const cue = vi.fn()
  clock.play('sym_wild', 'collect', cue)

  clock.advance(250)
  expect(cue).not.toHaveBeenCalled()
  clock.advance(100)
  expect(cue).toHaveBeenCalledExactlyOnceWith('orb_release')
  clock.advance(100)
  expect(cue).toHaveBeenCalledTimes(1)
})

// Created by AA-057.
test('a paused Angler waits at 250 ms while the meter keeps running', () => {
  const clock = createMotionClock()
  const release = vi.fn()
  const change = vi.fn()
  const angler = clock.play('sym_wild', 'collect', release)
  clock.advance(250)
  angler.pause()
  const meter = clock.play('lure_meter', 'bump', change)
  clock.advance(100)
  expect(angler.positionMs).toBe(250)
  expect(release).not.toHaveBeenCalled()
  expect(meter.positionMs).toBe(100)
  expect(change).toHaveBeenCalledExactlyOnceWith('value_change')

  angler.resume()
  clock.advance(49)
  expect(release).not.toHaveBeenCalled()
  clock.advance(1)
  expect(release).toHaveBeenCalledExactlyOnceWith('orb_release')
  clock.advance(1)
  expect(release).toHaveBeenCalledTimes(1)
  expect(change).toHaveBeenCalledTimes(1)
})

// Created by AA-057.
test('a cancelled collection cannot be resumed or emit a late orb', () => {
  const clock = createMotionClock()
  const cue = vi.fn()
  const angler = clock.play('sym_wild', 'collect', cue)
  clock.advance(250)
  angler.cancel()
  angler.resume()
  clock.advance(1000)
  expect(angler.positionMs).toBe(250)
  expect(cue).not.toHaveBeenCalled()
})

// Created by AA-057.
test('a long frame finishes collect at 900 ms and wraps the 2400 ms idle loop', () => {
  const clock = createMotionClock()
  const cue = vi.fn()
  const collect = clock.play('sym_wild', 'collect', cue)
  const idle = clock.play('sym_wild', 'idle')
  clock.advance(5000)
  expect(collect.positionMs).toBe(900)
  expect(idle.positionMs).toBe(200)
  expect(cue).toHaveBeenCalledExactlyOnceWith('orb_release')
  clock.advance(50)
  expect(collect.positionMs).toBe(900)
  expect(idle.positionMs).toBe(250)
  expect(cue).toHaveBeenCalledTimes(1)
})

// Created by AA-057.
test('a cue can replace another motion without giving its replacement the past frame', () => {
  const clock = createMotionClock()
  const release = vi.fn()
  // Callback created by AA-057.
  clock.play('lure_meter', 'bump', () => {
    first.cancel()
    clock.play('sym_wild', 'collect', release)
  })
  const first = clock.play('sym_wild', 'collect', release)

  clock.advance(350)
  expect(release).not.toHaveBeenCalled()
  clock.advance(300)
  expect(release).toHaveBeenCalledExactlyOnceWith('orb_release')
})

// Created by AA-057.
test('invalid frame times cannot rewind a release or corrupt the next frame', () => {
  const clock = createMotionClock()
  const cue = vi.fn()
  const angler = clock.play('sym_wild', 'collect', cue)
  clock.advance(350)
  clock.advance(-100)
  clock.advance(100)
  expect(cue).toHaveBeenCalledTimes(1)
  clock.advance(NaN)
  clock.advance(Infinity)
  clock.advance(50)
  expect(angler.positionMs).toBe(500)
})

// Created by AA-108.
test('a layout change redraws only active effects without advancing time or firing cues', () => {
  const clock = createMotionClock()
  const cue = vi.fn()
  const angler = clock.play('sym_wild', 'collect', cue)
  const tick = vi.fn()
  const redraw = vi.fn()
  const detach = clock.onFrame(tick, redraw)
  clock.advance(299)
  clock.reproject()
  expect(angler.positionMs).toBe(299)
  expect(cue).not.toHaveBeenCalled()
  expect(tick).toHaveBeenCalledExactlyOnceWith(299)
  expect(redraw).toHaveBeenCalledOnce()
  detach()
  clock.reproject()
  clock.advance(1)
  expect(redraw).toHaveBeenCalledOnce()
  expect(tick).toHaveBeenCalledOnce()
  expect(cue).toHaveBeenCalledExactlyOnceWith('orb_release')
})
