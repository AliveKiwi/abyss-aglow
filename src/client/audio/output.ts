import clips from '../data/audio.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import { filesFor, type AudioOutput, type Sound } from './mixer'

/** Created by AA-062. Modified by AA-063, AA-065, AA-073, AA-078, AA-079, AA-080, AA-094. */
export function openAudio(): AudioOutput {
  const context = new AudioContext()
  const ogg = Boolean(new Audio().canPlayType('audio/ogg; codecs="vorbis"'))
  const buffers = new Map<Sound, Promise<AudioBuffer>>()
  const buses: Record<string, GainNode> = {
    music: context.createGain(), ambience: context.createGain(), sfx: context.createGain(),
  }
  const master = context.createGain()
  master.connect(context.destination)
  for (const bus of Object.values(buses)) bus.connect(master)
  // Keep the scene loop running in place while the celebration plays over it.
  const sceneMusic = context.createGain()
  sceneMusic.connect(buses.music)

  /** Created by AA-073. */
  function fade(gain: AudioParam, target: number, durationMs: number) {
    const now = context.currentTime
    const value = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(durationMs ? value : target, now)
    if (durationMs) gain.linearRampToValueAtTime(target, now + durationMs / 1000)
  }

  /** Created by AA-062. */
  function visibility() {
    const update = document.hidden ? context.suspend() : context.resume()
    void update.catch(console.warn)
  }

  document.addEventListener('visibilitychange', visibility)
  visibility()

  /** Created by AA-062. */
  async function load(id: Sound) {
    for (const url of filesFor(clips[id], ogg)) {
      try {
        const response = await fetch(url)
        if (response.ok) return await context.decodeAudioData(await response.arrayBuffer())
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

  // Decode impacts ahead of time. The dive prepares its own sound with the feature art.
  for (const id of Object.keys(clips) as Sound[]) {
    if (clips[id].bus === 'sfx' && id !== 'fs_intro_dive') bufferFor(id)
  }

  /** Created by AA-062. Modified by AA-065, AA-073, AA-078, AA-079. */
  function play(id: Sound, fadeMs = 0) {
    const clip = clips[id]
    let source: AudioBufferSourceNode | undefined
    let level: GainNode | undefined
    let stopped = false

    // Callback created by AA-062. Modified by AA-065, AA-073, AA-079.
    void bufferFor(id).then(buffer => {
      if (stopped) return
      source = context.createBufferSource()
      source.buffer = buffer
      source.loop = clip.loop
      level = context.createGain()
      const now = context.currentTime
      level.gain.setValueAtTime(fadeMs ? 0 : clip.volume, now)
      if (fadeMs) level.gain.linearRampToValueAtTime(clip.volume, now + fadeMs / 1000)
      if (id === 'mus_bigwin_loop') fade(sceneMusic.gain, presentation.audio.duckMusicDuringBigWin, fadeMs)
      const scene = id === 'mus_base_loop' || id === 'mus_freespins_loop'
      source.connect(level).connect(scene ? sceneMusic : buses[clip.bus])
      source.start()
    // Callback created by AA-062. Modified by AA-079.
    }).catch(error => {
      console.warn(error)
    })

    /** Created by AA-062. Modified by AA-065, AA-073. */
    return function stop(durationMs = 0) {
      if (stopped) return
      stopped = true
      if (!source || !level) return
      if (id === 'mus_bigwin_loop') fade(sceneMusic.gain, 1, durationMs)
      if (!durationMs) return source.stop()
      fade(level.gain, 0, durationMs)
      source.stop(context.currentTime + durationMs / 1000)
    }
  }

  /** Created by AA-078. */
  function musicLevel(level: number) {
    fade(sceneMusic.gain, level, presentation.audio.musicFade)
  }

  /** Created by AA-080. */
  function setMuted(muted: boolean) {
    master.gain.setValueAtTime(muted ? 0 : 1, context.currentTime)
  }

  /** Created by AA-094. */
  function setMusicMuted(muted: boolean) {
    buses.music.gain.setValueAtTime(muted ? 0 : 1, context.currentTime)
  }

  return { play, musicLevel, prepare, setMuted, setMusicMuted }
}
