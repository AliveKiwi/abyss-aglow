import clips from '../data/audio.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }

export type Sound = keyof typeof clips
export type Stop = (fadeMs?: number) => void
export type Play = (sound: Sound, fadeMs?: number) => Stop | undefined
export type SceneTrack = 'mus_base_loop' | 'mus_freespins_loop'
export type AudioOutput = {
  play: Play
  musicLevel: (level: number) => void
  prepare: (sound: Sound) => Promise<void>
  setMuted: (muted: boolean) => void
}

/** Created by AA-062. */
export function filesFor(clip: typeof clips[Sound], ogg: boolean) {
  return ogg ? [clip.ogg, clip.m4a] : [clip.m4a]
}

/** Created by AA-062. Modified by AA-078, AA-079, AA-080. */
export function connectMixer(input: EventTarget, open: () => AudioOutput) {
  let output: AudioOutput | undefined
  let stopMusic: Stop | undefined
  let scene: SceneTrack = 'mus_base_loop'
  const gestures = ['pointerup', 'keydown', 'click']

  /** Created by AA-079. Modified by AA-080. */
  function music(track: SceneTrack, fadeMs = 0) {
    // A saved feature can select its music before the first user gesture.
    scene = track
    stopMusic?.()
    stopMusic = output?.play(track, fadeMs)
  }

  /** Created by AA-062. Modified by AA-078, AA-079, AA-080. */
  function unlock() {
    if (output) return
    output = open()
    for (const event of gestures) input.removeEventListener(event, unlock, true)
    music(scene, presentation.audio.musicFade)
    output.play('amb_underwater_loop', 0)
  }

  for (const event of gestures) input.addEventListener(event, unlock, true)
  return {
    music,
    // Callback created by AA-080.
    setMuted: (muted: boolean) => output?.setMuted(muted),
    // Callback created by AA-062. Modified by AA-078, AA-079.
    play: (sound: Sound, fadeMs = 0) => output?.play(sound, fadeMs),
    // Callback created by AA-078. Modified by AA-079.
    musicLevel: (level: number) => output?.musicLevel(level),
    // Callback created by AA-079.
    prepare: (sound: Sound) => output?.prepare(sound) ?? Promise.resolve(),
  }
}
