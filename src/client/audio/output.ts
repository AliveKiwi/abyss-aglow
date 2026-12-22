import clips from '../data/audio.json' with { type: 'json' }
import { filesFor, type Play, type Sound } from './mixer'

/** Created by AA-062. Modified by AA-063, AA-065. */
export function openAudio(): Play {
  const context = new AudioContext()
  const ogg = Boolean(new Audio().canPlayType('audio/ogg; codecs="vorbis"'))
  const buffers = new Map<Sound, Promise<AudioBuffer>>()
  const buses: Record<string, GainNode> = {
    music: context.createGain(), ambience: context.createGain(), sfx: context.createGain(),
  }
  for (const bus of Object.values(buses)) bus.connect(context.destination)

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

  // Decode impacts ahead of time so a landing does not trigger a network round trip.
  for (const id of Object.keys(clips) as Sound[]) {
    if (clips[id].bus !== 'sfx') continue
    const pending = load(id)
    buffers.set(id, pending)
    // Callback created by AA-063.
    void pending.catch(() => buffers.delete(id))
  }

  /** Created by AA-062. Modified by AA-065. */
  return function play(id, fadeMs = 0) {
    const clip = clips[id]
    if (!buffers.has(id)) buffers.set(id, load(id))
    let source: AudioBufferSourceNode | undefined
    let level: GainNode | undefined
    let stopped = false

    // Callback created by AA-062. Modified by AA-065.
    void buffers.get(id)!.then(buffer => {
      if (stopped) return
      source = context.createBufferSource()
      source.buffer = buffer
      source.loop = clip.loop
      level = context.createGain()
      const now = context.currentTime
      level.gain.setValueAtTime(fadeMs ? 0 : clip.volume, now)
      if (fadeMs) level.gain.linearRampToValueAtTime(clip.volume, now + fadeMs / 1000)
      source.connect(level).connect(buses[clip.bus])
      source.start()
    // Callback created by AA-062.
    }).catch(error => {
      buffers.delete(id)
      console.warn(error)
    })

    /** Created by AA-062. Modified by AA-065. */
    return function stop(durationMs = 0) {
      if (stopped) return
      stopped = true
      if (!source || !level) return
      if (!durationMs) return source.stop()
      const now = context.currentTime
      const end = now + durationMs / 1000
      const volume = level.gain.value
      level.gain.cancelScheduledValues(now)
      level.gain.setValueAtTime(volume, now)
      level.gain.linearRampToValueAtTime(0, end)
      source.stop(end)
    }
  }
}
