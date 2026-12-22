import { expect, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { connectMixer, filesFor } from './mixer'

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
