import { expect, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { connectMixer, filesFor } from './mixer'

// Created by AA-062.
test.each(['pointerup', 'keydown', 'click'])('first %s opens one mixer with two loops', event => {
  const input = new EventTarget()
  const play = vi.fn()
  // Callback created by AA-062.
  const open = vi.fn(() => play)
  connectMixer(input, open)
  expect(open).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalled()
  input.dispatchEvent(new Event(event))
  input.dispatchEvent(new Event('click'))
  input.dispatchEvent(new Event('keydown'))
  expect(open).toHaveBeenCalledOnce()
  expect(play.mock.calls).toEqual([['mus_base_loop', 600], ['amb_underwater_loop', 0]])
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
