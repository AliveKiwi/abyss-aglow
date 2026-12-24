import type { DurableObjectNamespace } from '@cloudflare/workers-types'
import { DurableObject } from 'cloudflare:workers'
import { ack } from './http/ack'
import { freeSpin } from './http/free-spin'
import { issueGuest, matchesGuest, readGuestKey } from './http/guest'
import { history } from './http/history'
import { initReply, isInitRequest } from './http/init'
import { clientAddress, createTrafficLimits, readHostedBody } from './http/limits'
import { spin } from './http/spin'
import { serverError, sessionExpired } from './http/spin-request'
import { getPublicConfig } from './session/config'
import { durableDatabase } from './storage/database'
import { renewSave } from './storage/retention'
import { createSqliteSessionStore } from './storage/sqlite'

interface Bindings {
  AA_ORIGIN?: string
  AA_ACCESS?: string
  ASSETS?: { fetch(request: Request): Promise<Response> }
  SAVES: DurableObjectNamespace<GameSave>
}

const actions = { '/spin': spin, '/freespin': freeSpin, '/history': history, '/ack': ack }
const limits = createTrafficLimits()
const game = getPublicConfig()
const privateHeaders = { 'Cache-Control': 'private, no-store' }
type Route = '/init' | keyof typeof actions

/** Created by AA-133. */
function isRoute(path: string): path is Route {
  return path === '/init' || Object.hasOwn(actions, path)
}

/** Created by AA-133. */
function reject(status: number, wait?: number) {
  const headers = new Headers(privateHeaders)
  if (wait) headers.set('Retry-After', String(wait))
  return new Response(null, { status, headers })
}

/** Created by AA-133. */
function json(reply: unknown) {
  return Response.json(reply, { headers: privateHeaders })
}

/** Only the Worker binding can call this object. Created by AA-133. */
export class GameSave extends DurableObject {
  private sessions?: ReturnType<typeof createSqliteSessionStore>

  /** Created by AA-137. */
  async alarm() {
    // Callback created by AA-137.
    await this.ctx.blockConcurrencyWhile(async () => {
      if (await this.ctx.storage.getAlarm() !== null) return
      await this.ctx.storage.deleteAll()
      this.sessions = undefined
    })
  }

  /** Created by AA-133. Modified by AA-137. */
  async play(key: string, path: Route, body: unknown, create = false) {
    if (!this.sessions) {
      const db = durableDatabase(this.ctx.storage)
      // An unknown cookie cannot create a database under a client-chosen identity.
      if (!create && !db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sessions'").get()) return
      this.sessions = createSqliteSessionStore(db)
    }
    const guest = create ? this.sessions.open(key) : this.sessions.findByToken(key)
    if (!guest) return
    if (path !== '/init' && !matchesGuest(body, guest)) return sessionExpired
    await renewSave(this.ctx.storage, Date.now())
    if (path === '/init') return initReply(guest, game)
    return actions[path](body, this.sessions)
  }
}

export default {
  /** Created by AA-133. Modified by AA-138. */
  async fetch(request: Request, env: Bindings) {
    const url = new URL(request.url)
    const origin = env.AA_ORIGIN
    if (!env.SAVES || !origin?.startsWith('https://') || URL.parse(origin)?.origin !== origin) return reject(503)
    if (url.protocol === 'http:' && url.host === new URL(origin).host) {
      return Response.redirect(origin + url.pathname + url.search, 308)
    }
    if (url.origin !== origin) return reject(403)
    if (request.method === 'GET' && url.pathname === '/api/health') return json({ ok: true })
    if (origin === 'https://abyss.alivekiwi.com' && env.AA_ACCESS !== 'open') {
      if (url.pathname.startsWith('/api/')) return reject(503)
      return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Abyss Aglow · Maintenance</title><body style="margin:12vh 8vw;background:#031831;color:#def;font:1.2rem system-ui"><h1>Abyss Aglow</h1><p>The practice game is temporarily unavailable. Please try again later.</p></body></html>', {
        status: 503, headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '300' },
      })
    }
    if (env.ASSETS && (url.pathname === '/' || url.pathname === '/index.html')) return env.ASSETS.fetch(request)
    const path = url.pathname.slice('/api'.length)
    if (request.method !== 'POST' || !url.pathname.startsWith('/api/') || !isRoute(path)) return reject(404)
    if (request.headers.get('Origin') !== origin) return reject(403)
    const address = clientAddress(request)
    const wait = limits.request(address)
    if (wait) return reject(429, wait)
    if (!request.body) return reject(400)
    const read = await readHostedBody(request.body, request.headers.get('Content-Length'))
    if (read.status) return reject(read.status)
    const body = read.body
    if (path === '/init' && !isInitRequest(body, game.math.id)) return reject(400)

    try {
      const existing = readGuestKey(request.headers.get('Cookie') ?? '')
      if (existing) {
        const reply = await env.SAVES.getByName(existing).play(existing, path, body)
        if (reply === null) return reject(400)
        if (reply !== undefined) return json(reply)
      }
      if (path !== '/init') return json(sessionExpired)
      const retryAfter = limits.guest(address)
      if (retryAfter) return reject(429, retryAfter)
      const { key, setCookie } = issueGuest()
      const created = await env.SAVES.getByName(key).play(key, path, body, true)
      if (!created) return json(serverError)
      const response = json(created)
      response.headers.set('Set-Cookie', setCookie)
      return response
    } catch {
      return json(serverError)
    }
  },
}
