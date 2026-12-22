import clips from '../data/audio.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }

export type Sound = keyof typeof clips
export type Stop = (fadeMs?: number) => void
export type Play = (sound: Sound, fadeMs?: number) => Stop | undefined
export type AudioOutput = { play: Play, musicLevel: (level: number) => void }

/** Created by AA-062. */
export function filesFor(clip: typeof clips[Sound], ogg: boolean) {
  return ogg ? [clip.ogg, clip.m4a] : [clip.m4a]
}

/** Created by AA-062. Modified by AA-078. */
export function connectMixer(input: EventTarget, open: () => AudioOutput): AudioOutput {
  let output: AudioOutput | undefined
  const gestures = ['pointerup', 'keydown', 'click']

  /** Created by AA-062. Modified by AA-078. */
  function unlock() {
    if (output) return
    output = open()
    for (const event of gestures) input.removeEventListener(event, unlock, true)
    output.play('mus_base_loop', presentation.audio.musicFade)
    output.play('amb_underwater_loop', 0)
  }

  for (const event of gestures) input.addEventListener(event, unlock, true)
  return {
    // Callback created by AA-062. Modified by AA-078.
    play: (sound, fadeMs = 0) => output?.play(sound, fadeMs),
    // Callback created by AA-078.
    musicLevel: level => output?.musicLevel(level),
  }
}
