import { bindButton } from './button'
import strings from '../data/strings.en.json' with { type: 'json' }
import type { connectMixer } from '../audio/mixer'

export type Memory = {
  getItem(key: string): string | null | undefined
  setItem(key: string, value: string): void
}

/** Created by AA-094. */
export function preference(name: string, memory?: Memory) {
  const key = `abyss-aglow.${name}`
  let value = false
  try {
    value = (memory ?? localStorage).getItem(key) === 'true'
  } catch {
    // A restricted tab can still keep choices until reload.
  }
  return {
    /** Created by AA-094. */
    get active() { return value },
    /** Created by AA-094. */
    toggle() {
      value = !value
      try {
        (memory ?? localStorage).setItem(key, String(value))
      } catch {
        // Storage may be read-only.
      }
      return value
    },
  }
}

/** Created by AA-094. */
export function createPreferences(audio: ReturnType<typeof connectMixer>, memory?: Memory) {
  const master = preference('muted', memory)
  const music = preference('musicMuted', memory)
  audio.setMuted(master.active)
  audio.setMusicMuted(music.active)
  return {
    /** Created by AA-094. */
    get soundOn() { return !master.active },
    /** Created by AA-094. */
    get musicOn() { return !music.active },
    /** Created by AA-094. */
    toggleSound() { audio.setMuted(master.toggle()) },
    /** Created by AA-094. */
    toggleMusic() { audio.setMusicMuted(music.toggle()) },
  }
}

/** Created by AA-094. */
export function connectPreferences(root: HTMLElement, prefs: ReturnType<typeof createPreferences>) {
  const sound = root.querySelector<HTMLButtonElement>('#sound')!
  const master = root.querySelector<HTMLButtonElement>('#menu-sound')!
  const music = root.querySelector<HTMLButtonElement>('#menu-music')!
  sound.hidden = sound.disabled = false
  sound.ariaLabel = master.textContent = strings.ui.sound
  music.textContent = strings.ui.music

  /** Created by AA-094. */
  function refresh() {
    sound.ariaPressed = master.ariaPressed = String(prefs.soundOn)
    music.ariaPressed = String(prefs.musicOn)
  }
  /** Created by AA-080. Modified by AA-094. */
  function toggleSound() {
    prefs.toggleSound()
    refresh()
  }
  bindButton(sound, toggleSound)
  bindButton(master, toggleSound)
  // Callback created by AA-094.
  bindButton(music, () => {
    prefs.toggleMusic()
    refresh()
  })
  refresh()
}
