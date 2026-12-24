// Temporary entry point for a disposable preview guest. Never packaged in the release.
import { createHash } from 'node:crypto'
import game, { GameSave as ArchiveSave } from './worker.mjs'

export class GameSave extends ArchiveSave {
  /** Created by AA-138. */
  async checkpoint() {
    if (await this.ctx.storage.get('drill')) return false
    await this.ctx.storage.put('drill', await this.ctx.storage.getCurrentBookmark())
    return true
  }

  /** Created by AA-138. */
  async rewind() {
    const bookmark = await this.ctx.storage.get('drill')
    if (!bookmark) return false
    await this.ctx.storage.onNextSessionRestoreBookmark(bookmark)
    this.ctx.abort('Restart disposable preview guest')
  }
}

export default {
  /** Created by AA-138. */
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!/^https:\/\/abyss-aglow-preview\.[a-z0-9-]+\.workers\.dev$/.test(env.AA_ORIGIN)
      || url.origin !== env.AA_ORIGIN) return new Response(null, { status: 403 })
    if (url.pathname !== '/api/rehearsal') return game.fetch(request, env)
    const token = /^__Host-abyss-guest=([a-f0-9]{64})$/.exec(request.headers.get('cookie') ?? '')?.[1]
    if (!token || request.method !== 'POST' || request.headers.get('origin') !== url.origin) {
      return new Response(null, { status: 403 })
    }
    const digest = createHash('sha256').update(token).digest('hex')
    if (digest !== env.DRILL_GUEST) return new Response(null, { status: 403 })
    const save = env.SAVES.getByName('guest:' + digest)
    const step = request.headers.get('X-Drill')
    if (step === 'save') return Response.json({ saved: await save.checkpoint() })
    if (step === 'restore') {
      try { await save.rewind() } catch {
        // The object disconnects on abort. Only a separate read can prove recovery.
        return new Response(null, { status: 202 })
      }
    }
    if (step === 'failed-check') return new Response(null, { status: 503 })
    return new Response(null, { status: 409 })
  },
}
