import { expect, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { connectMixer, filesFor } from './mixer'
import { softenLoop } from './output'

// Created by AA-113.
test('a decoded loop meets at zero without shortening its beat or changing the middle', () => {
  const samples = new Float32Array(480).fill(0.25)
  samples.fill(-0.25, 240)
  softenLoop(samples, 48_000)
  expect(samples[0]).toBe(0)
  expect(samples[1]).toBeGreaterThan(0)
  expect(samples[1]).toBeLessThan(0.01)
  expect(samples[48]).toBe(0.25)
  expect(samples[431]).toBe(-0.25)
  expect(samples[478]).toBeGreaterThan(-0.01)
  expect(Math.abs(samples[479])).toBe(0)
})

/** Created by AA-113. */
function watchMixer() {
  const input = new EventTarget()
  const output = {
    play: vi.fn().mockReturnValue(vi.fn()), musicLevel: vi.fn(), prepare: vi.fn(),
    setMuted: vi.fn(), setMusicMuted: vi.fn(),
  }
  // Callback created by AA-113.
  const mixer = connectMixer(input, () => output)
  /** Created by AA-113. */
  function unlock() {
    input.dispatchEvent(new Event('click'))
  }
  return { mixer, output, unlock }
}

// Created by AA-113.
test('a restored total panel lowers the first audible frame and clears on the surface', () => {
  const { mixer, output, unlock } = watchMixer()
  mixer.music('mus_freespins_loop')
  mixer.musicLevel(0.4)
  expect(output.play).not.toHaveBeenCalled()
  unlock()
  expect(output.musicLevel).toHaveBeenCalledBefore(output.play)
  expect(output.musicLevel).toHaveBeenCalledExactlyOnceWith(0.4, 0)
  mixer.musicLevel(1)
  mixer.music('mus_base_loop')
  expect(output.musicLevel).toHaveBeenLastCalledWith(1)
  expect(output.play).toHaveBeenLastCalledWith('mus_base_loop', 0)
})

// Created by AA-113.
test.each([0, 450])('a Big Win ending in %i ms restores the scene once and leaves both mutes alone', fade => {
  const { mixer, output, unlock } = watchMixer()
  mixer.setMuted(true)
  mixer.setMusicMuted(true)
  unlock()
  mixer.musicLevel(0.4)
  mixer.musicLevel(1)
  mixer.music('mus_freespins_loop')
  const stopWin = vi.fn()
  output.play.mockReturnValueOnce(stopWin)
  const close = mixer.play('mus_bigwin_loop', 600)
  close?.(fade)
  close?.()
  expect(stopWin).toHaveBeenCalledExactlyOnceWith(fade)
  mixer.musicLevel(0.4)
  mixer.musicLevel(1)
  mixer.music('mus_base_loop')
  expect(output.musicLevel.mock.calls).toEqual([
    [0.4], [1], [0.35, 600], [1, fade], [0.4], [1],
  ])
  expect(output.setMuted.mock.calls).toEqual([[true]])
  expect(output.setMusicMuted.mock.calls).toEqual([[true]])
  mixer.setMuted(false)
  expect(output.setMusicMuted.mock.calls).toEqual([[true]])
})

// Created by AA-113.
test('a late close cannot release a newer title or override the panel underneath', () => {
  const { mixer, output, unlock } = watchMixer()
  unlock()
  const first = mixer.play('mus_bigwin_loop', 600)
  const current = mixer.play('mus_bigwin_loop', 600)
  mixer.musicLevel(0.4)
  first?.()
  expect(output.musicLevel.mock.calls).toEqual([[0.35, 600], [0.35, 600]])
  current?.()
  expect(output.musicLevel).toHaveBeenLastCalledWith(0.4, 0)
})

// Created by AA-113.
test('unlocking a saved Big Win starts only a still-visible celebration', () => {
  const { mixer, output, unlock } = watchMixer()
  mixer.music('mus_freespins_loop')
  const close = mixer.play('mus_bigwin_loop', 600)
  expect(output.play).not.toHaveBeenCalled()
  unlock()
  expect(output.musicLevel).toHaveBeenCalledExactlyOnceWith(0.35, 0)
  expect(output.play).toHaveBeenLastCalledWith('mus_bigwin_loop', 600)
  close?.()
  expect(output.musicLevel).toHaveBeenLastCalledWith(1, 0)

  const skipped = watchMixer()
  skipped.mixer.play('mus_bigwin_loop', 600)?.()
  skipped.mixer.musicLevel(0.4)
  skipped.unlock()
  expect(skipped.output.play).not.toHaveBeenCalledWith('mus_bigwin_loop', 600)
  expect(skipped.output.musicLevel).toHaveBeenCalledExactlyOnceWith(0.4, 0)
})

// Created by AA-062. Modified by AA-078, AA-079, AA-080.
test.each(['pointerup', 'keydown', 'click'])('first %s opens one mixer with two loops', event => {
  const input = new EventTarget()
  const play = vi.fn()
  const musicLevel = vi.fn()
  // Callback created by AA-062. Modified by AA-078, AA-079, AA-080.
  const open = vi.fn(() => ({ play, musicLevel, prepare: vi.fn(), setMuted: vi.fn() }))
  const mixer = connectMixer(input, open)
  expect(open).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalled()
  input.dispatchEvent(new Event(event))
  input.dispatchEvent(new Event('click'))
  mixer.musicLevel(0.4)
  mixer.musicLevel(1)
  expect(musicLevel.mock.calls).toEqual([[0.4], [1]])
  input.dispatchEvent(new Event('keydown'))
  expect(open).toHaveBeenCalledOnce()
  expect(play.mock.calls).toEqual([['mus_base_loop', 600], ['amb_underwater_loop', 0]])
})

// Created by AA-079. Modified by AA-080.
test('preparing music keeps the old loop audible until the scene changes and leaves ambience alone', async () => {
  const input = new EventTarget()
  const base = vi.fn()
  const deep = vi.fn()
  const ambience = vi.fn()
  const play = vi.fn().mockReturnValueOnce(base).mockReturnValueOnce(ambience).mockReturnValueOnce(deep)
  const prepare = vi.fn()
  // Callback created by AA-079. Modified by AA-080.
  const mixer = connectMixer(input, () => ({ play, prepare, musicLevel: vi.fn(), setMuted: vi.fn() }))
  input.dispatchEvent(new Event('click'))
  await mixer.prepare('mus_freespins_loop')
  expect(prepare).toHaveBeenCalledExactlyOnceWith('mus_freespins_loop')
  expect(play).toHaveBeenCalledTimes(2)
  expect(base).not.toHaveBeenCalled()
  mixer.music('mus_freespins_loop')
  expect(base).toHaveBeenCalledOnce()
  expect(play).toHaveBeenLastCalledWith('mus_freespins_loop', 0)
  mixer.music('mus_base_loop')
  expect(deep).toHaveBeenCalledOnce()
  expect(play).toHaveBeenLastCalledWith('mus_base_loop', 0)
  expect(ambience).not.toHaveBeenCalled()
})

// Created by AA-080.
test('the first gesture in a saved feature starts its own music and mute keeps both loops running', () => {
  const input = new EventTarget()
  const play = vi.fn()
  const setMuted = vi.fn()
  // Callback created by AA-080.
  const mixer = connectMixer(input, () => ({ play, setMuted, prepare: vi.fn(), musicLevel: vi.fn() }))
  mixer.music('mus_freespins_loop')
  expect(play).not.toHaveBeenCalled()
  input.dispatchEvent(new Event('click'))
  mixer.setMuted(true)
  mixer.setMuted(false)
  expect(setMuted.mock.calls).toEqual([[true], [false]])
  expect(play.mock.calls).toEqual([['mus_freespins_loop', 600], ['amb_underwater_loop', 0]])
})

// Created by AA-118.
test('mute skips short reel effects and keeps loops and transitions in time', () => {
  const input = new EventTarget()
  const play = vi.fn()
  // Callback created by AA-118.
  const mixer = connectMixer(input, () => ({ play, setMuted: vi.fn(), prepare: vi.fn(), musicLevel: vi.fn() }))
  input.dispatchEvent(new Event('click'))
  play.mockClear()
  mixer.setMuted(true)
  mixer.play('ui_spin')
  mixer.play('reel_spin_loop')
  mixer.play('reel_stop_1')
  mixer.play('fs_intro_dive')
  mixer.setMuted(false)
  mixer.play('reel_stop_2')
  expect(play.mock.calls).toEqual([['reel_spin_loop', 0], ['fs_intro_dive', 0], ['reel_stop_2', 0]])
})

// Created by AA-062.
test('both base loops have local Ogg and M4A copies, a bus and a level', async () => {
  const { default: clips } = await import('../data/audio.json')
  expect(clips.mus_base_loop).toMatchObject({ loop: true, volume: 0.55, bus: 'music' })
  expect(clips.amb_underwater_loop).toMatchObject({ loop: true, volume: 0.3, bus: 'ambience' })
  for (const clip of Object.values(clips)) {
    expect(filesFor(clip, true)).toEqual([clip.ogg, clip.m4a])
    expect(filesFor(clip, false)).toEqual([clip.m4a])
    expect(clip.ogg.endsWith('.ogg')).toBe(true)
    expect(clip.m4a.endsWith('.m4a')).toBe(true)
    for (const path of [clip.ogg, clip.m4a]) expect(hasPublicFile(path), path).toBe(true)
  }
})
