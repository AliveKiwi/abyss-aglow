import clips from '../data/audio.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }

export type Sound = keyof typeof clips
export type Stop = (fadeMs?: number) => void
export type Play = (sound: Sound, fadeMs?: number) => Stop | undefined
export type SceneTrack = 'mus_base_loop' | 'mus_freespins_loop'
export const bigWinSounds: readonly Sound[] = [
  'mus_bigwin_loop', 'bigwin_start', 'bigwin_tier_up', 'bigwin_end', 'coin_shower_loop',
]
export type AudioOutput = {
  play: Play
  musicLevel: (level: number, fadeMs?: number) => void
  prepare: (sound: Sound) => Promise<void>
  setMuted: (muted: boolean) => void
  setPaused?: (paused: boolean) => void
  setMusicMuted?: (muted: boolean) => void
}

/** Created by AA-062. */
export function filesFor(clip: typeof clips[Sound], ogg: boolean) {
  return ogg ? [clip.ogg, clip.m4a] : [clip.m4a]
}

/** Created by AA-062. Modified by AA-078, AA-079, AA-080, AA-094, AA-107, AA-113, AA-118. */
export function connectMixer(input: EventTarget, open: () => AudioOutput) {
  let output: AudioOutput | undefined
  let paused = false
  let masterMuted = false
  let musicMuted = false
  let panelLevel = 1
  let celebration: { fadeMs: number, stop?: Stop } | undefined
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

  /** Created by AA-062. Modified by AA-078, AA-079, AA-080, AA-094, AA-107, AA-113. */
  function unlock() {
    if (output) return
    output = open()
    if (masterMuted) output.setMuted(true)
    if (musicMuted) output.setMusicMuted?.(true)
    output.setPaused?.(paused)
    const level = celebration ? presentation.audio.duckMusicDuringBigWin : panelLevel
    if (level !== 1) output.musicLevel(level, 0)
    for (const event of gestures) input.removeEventListener(event, unlock, true)
    music(scene, presentation.audio.musicFade)
    output.play('amb_underwater_loop', 0)
    if (celebration) celebration.stop = output.play('mus_bigwin_loop', celebration.fadeMs)
  }

  for (const event of gestures) input.addEventListener(event, unlock, true)
  return {
    music,
    /** Created by AA-107. */
    setPaused(value: boolean) {
      paused = value
      output?.setPaused?.(value)
    },
    // Callback created by AA-080. Modified by AA-094.
    setMuted(muted: boolean) {
      masterMuted = muted
      output?.setMuted(muted)
    },
    /** Created by AA-094. */
    setMusicMuted(muted: boolean) {
      musicMuted = muted
      output?.setMusicMuted?.(muted)
    },
    /** Created by AA-062. Modified by AA-078, AA-079, AA-113, AA-118. */
    play(sound: Sound, fadeMs = 0) {
      // Keep loops and long transition cues in time if the player unmutes mid-spin.
      if (masterMuted && (sound === 'ui_spin' || sound.startsWith('reel_stop_'))) return
      if (sound !== 'mus_bigwin_loop') return output?.play(sound, fadeMs)
      celebration?.stop?.()
      const win = { fadeMs, stop: output?.play(sound, fadeMs) }
      celebration = win
      output?.musicLevel(presentation.audio.duckMusicDuringBigWin, fadeMs)
      /** Created by AA-113. */
      return function endCelebration(durationMs = 0) {
        if (celebration !== win) return
        celebration = undefined
        win.stop?.(durationMs)
        output?.musicLevel(panelLevel, durationMs)
      }
    },
    /** Created by AA-078. Modified by AA-079, AA-113. */
    musicLevel(level: number) {
      panelLevel = level
      if (!celebration) output?.musicLevel(level)
    },
    // Callback created by AA-079.
    prepare: (sound: Sound) => output?.prepare(sound) ?? Promise.resolve(),
  }
}
