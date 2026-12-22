import { expect, test, vi } from 'vitest'
import { connectMixer } from '../audio/mixer'
import { createPreferences } from './preferences'
import { createTurbo } from './turbo'

/** Created by AA-094. */
function storage() {
  const values = new Map<string, string>()
  return { getItem: values.get.bind(values), setItem: values.set.bind(values) }
}

// Created by AA-094.
test('music mute preserves effects and master mute survives scene changes and reload before unlock', () => {
  const memory = storage()
  const input = new EventTarget()
  const output = { play: vi.fn(), prepare: vi.fn(), musicLevel: vi.fn(), setMuted: vi.fn(), setMusicMuted: vi.fn() }
  // Callback created by AA-094.
  const mixer = connectMixer(input, () => output)
  const prefs = createPreferences(mixer, memory)
  input.dispatchEvent(new Event('click'))
  prefs.toggleMusic()
  mixer.play('payline_tick')
  expect(output.setMusicMuted).toHaveBeenLastCalledWith(true)
  expect(output.setMuted).not.toHaveBeenCalledWith(true)
  expect(output.play).toHaveBeenCalledWith('payline_tick', 0)
  prefs.toggleSound()
  mixer.music('mus_freespins_loop')
  expect(output.setMuted).toHaveBeenLastCalledWith(true)
  vi.clearAllMocks()
  // Callback created by AA-094.
  const again = connectMixer(input, () => output)
  createPreferences(again, memory)
  input.dispatchEvent(new Event('click'))
  expect(output.setMuted).toHaveBeenCalledBefore(output.play)
  expect(output.setMuted).toHaveBeenLastCalledWith(true)
  expect(output.setMusicMuted).toHaveBeenLastCalledWith(true)
})

// Created by AA-094.
test('a saved Turbo choice cannot override a later restriction', () => {
  const memory = storage()
  const button = Object.assign(new EventTarget(), { ariaLabel: '', ariaPressed: '', hidden: false, disabled: false })
  const allowed = createTurbo(button, true, memory)
  button.dispatchEvent(new Event('click'))
  expect(allowed.active).toBe(true)
  const fresh = Object.assign(new EventTarget(), { ariaLabel: '', ariaPressed: '', hidden: false, disabled: false })
  expect(createTurbo(fresh, false, memory).active).toBe(false)
  expect(fresh.hidden).toBe(true)
})
