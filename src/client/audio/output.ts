import clips from '../data/audio.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import { bigWinSounds, filesFor, type AudioOutput, type Sound } from './mixer'

const minimumFadeMs = 8

/** Bring both edges of a decoded channel to zero over one millisecond each.
 * Created by AA-113.
 */
export function softenLoop(samples: Float32Array, sampleRate: number) {
  const length = Math.min(Math.round(sampleRate / 1000), Math.floor(samples.length / 2))
  for (let i = 0; i < length; i++) {
    const gain = i / length
    samples[i] *= gain
    samples[samples.length - 1 - i] *= gain
  }
}

/** Created by AA-062. Modified by AA-063, AA-065, AA-073, AA-078, AA-079, AA-080, AA-094, AA-107, AA-113, AA-114. */
export function openAudio(): AudioOutput {
  const context = new AudioContext()
  const ogg = Boolean(new Audio().canPlayType('audio/ogg; codecs="vorbis"'))
  const buffers = new Map<Sound, Promise<AudioBuffer>>()
  let started = false
  const buses: Record<string, GainNode> = {
    music: context.createGain(), ambience: context.createGain(), sfx: context.createGain(),
  }
  // The trigger and tier chimes can peak over the playing scene and coin shower.
  buses.sfx.gain.value = presentation.audio.effectsGain
  const master = context.createGain()
  master.connect(context.destination)
  for (const bus of Object.values(buses)) bus.connect(master)
  // Keep the scene loop running in place while the celebration plays over it.
  const sceneMusic = context.createGain()
  sceneMusic.connect(buses.music)

  /** Created by AA-073. Modified by AA-113. */
  function fade(gain: AudioParam, target: number, requestedMs = 0) {
    // Apply saved settings before playback. Once audible, even a skip needs a short ramp.
    const durationMs = started ? Math.max(requestedMs, minimumFadeMs) : 0
    const now = context.currentTime
    const end = now + durationMs / 1000
    const value = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(durationMs ? value : target, now)
    if (durationMs) gain.linearRampToValueAtTime(target, end)
    return end
  }

  /** Created by AA-062. Modified by AA-107. */
  function setPaused(paused: boolean) {
    const update = paused ? context.suspend() : context.resume()
    void update.catch(console.warn)
  }

  /** Created by AA-062. Modified by AA-113. */
  async function load(id: Sound) {
    for (const url of filesFor(clips[id], ogg)) {
      try {
        const response = await fetch(url)
        if (!response.ok) continue
        const buffer = await context.decodeAudioData(await response.arrayBuffer())
        if (clips[id].loop) {
          for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            softenLoop(buffer.getChannelData(channel), buffer.sampleRate)
          }
        }
        return buffer
      } catch {
        // A browser may advertise Ogg but fail to decode this particular clip.
      }
    }
    throw new Error(`Cannot load audio for ${id}`)
  }

  /** Created by AA-079. */
  function bufferFor(id: Sound) {
    const cached = buffers.get(id)
    if (cached) return cached
    const pending = load(id)
    buffers.set(id, pending)
    // Callback created by AA-063.
    void pending.catch(() => buffers.delete(id))
    return pending
  }

  /** Created by AA-079. */
  async function prepare(id: Sound) {
    await bufferFor(id)
  }

  // Prepare reel impacts on the first gesture. The dive and celebrations load their own cues.
  for (const id of Object.keys(clips) as Sound[]) {
    if (id === 'fs_intro_dive' || id === 'max_win' || bigWinSounds.includes(id)) continue
    if (clips[id].bus === 'sfx') bufferFor(id)
  }

  /** Created by AA-062. Modified by AA-065, AA-073, AA-078, AA-079, AA-113. */
  function play(id: Sound, fadeMs = 0) {
    const clip = clips[id]
    let source: AudioBufferSourceNode | undefined
    let level: GainNode | undefined
    let stopped = false

    // Callback created by AA-062. Modified by AA-065, AA-073, AA-079, AA-113.
    void bufferFor(id).then(buffer => {
      if (stopped) return
      source = context.createBufferSource()
      source.buffer = buffer
      source.loop = clip.loop
      level = context.createGain()
      const now = context.currentTime
      level.gain.setValueAtTime(fadeMs ? 0 : clip.volume, now)
      if (fadeMs) level.gain.linearRampToValueAtTime(clip.volume, now + fadeMs / 1000)
      const scene = id === 'mus_base_loop' || id === 'mus_freespins_loop'
      source.connect(level).connect(scene ? sceneMusic : buses[clip.bus])
      source.start()
      started = true
    // Callback created by AA-062. Modified by AA-079.
    }).catch(error => {
      console.warn(error)
    })

    /** Created by AA-062. Modified by AA-065, AA-073, AA-113. */
    return function stop(durationMs = 0) {
      if (stopped) return
      stopped = true
      if (!source || !level) return
      const silentAt = fade(level.gain, 0, durationMs)
      source.stop(silentAt)
    }
  }

  /** Created by AA-078. Modified by AA-113. */
  function musicLevel(level: number, fadeMs = presentation.audio.musicFade) {
    fade(sceneMusic.gain, level, fadeMs)
  }

  /** Created by AA-080. Modified by AA-113. */
  function setMuted(muted: boolean) {
    fade(master.gain, muted ? 0 : 1)
  }

  /** Created by AA-094. Modified by AA-113. */
  function setMusicMuted(muted: boolean) {
    fade(buses.music.gain, muted ? 0 : 1)
  }

  return { play, musicLevel, prepare, setMuted, setMusicMuted, setPaused }
}
