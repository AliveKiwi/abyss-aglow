import type { Page } from '@playwright/test'

declare global {
  interface Window { sceneAudio: string[] }
}

/** Created by AA-077. Modified by AA-079, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088, AA-108, AA-139. */
export async function watchTrigger(page: Page, includePayout: boolean | 'all' = false) {
  // Follow the real file through decoding. Preloading alone must not count as playing it.
  // Callback created by AA-077. Modified by AA-079, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088, AA-108, AA-139.
  await page.addInitScript((payout: boolean | 'all') => {
    window.sceneAudio = []
    const files = new WeakMap<ArrayBuffer, string>()
    const clips = new WeakMap<AudioBuffer, string>()
    const read = Response.prototype.arrayBuffer
    const decode = AudioContext.prototype.decodeAudioData
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    /** Created by AA-077. Modified by AA-079, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088, AA-108, AA-139. */
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this)
      const id = (payout === 'all' ? this.url.match(/\/([a-z0-9_]*)\.(?:ogg|m4a)$/)?.[1] : undefined)
        ?? this.url.match(/\/(mus_base_loop|fs_trigger|fs_outro_surface|max_win|fs_total_win|fs_retrigger|fs_intro_dive|mus_freespins_loop|multiplier_wisp|multiplier_up_[1-8])\./)?.[1]
        ?? (payout ? this.url.match(/\/(win_medium|win_large|countup_loop|countup_end|bigwin_start|bigwin_tier_up|bigwin_end)\./)?.[1] : undefined)
      if (id) files.set(bytes, id)
      return bytes
    }
    /** Created by AA-077. Modified by AA-079. */
    AudioContext.prototype.decodeAudioData = async function (bytes, ...callbacks) {
      const audio = await decode.call(this, bytes, ...callbacks)
      const id = files.get(bytes)
      if (id) clips.set(audio, id)
      return audio
    }
    /** Created by AA-077. Modified by AA-079. */
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.call(this, ...args)
      const id = this.buffer && clips.get(this.buffer)
      if (id) window.sceneAudio.push(id)
    }
    /** Created by AA-079. */
    AudioBufferSourceNode.prototype.stop = function (...args) {
      stop.call(this, ...args)
      const id = this.buffer && clips.get(this.buffer)
      if (id) window.sceneAudio.push('stop ' + id)
    }
  }, includePayout)
  /** Created by AA-077. Modified by AA-079. */
  return function sounds() {
    // Callback created by AA-077. Modified by AA-079.
    return page.evaluate(() => window.sceneAudio)
  }
}
