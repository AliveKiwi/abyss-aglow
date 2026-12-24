import { createServer, type ServerResponse } from 'node:http'
import { json } from 'node:stream/consumers'
import type { IntegerDraw } from '../rounds/stops'
import { createSessionStore, type SessionStore } from '../session/open'
import { ack } from './ack'
import { freeSpin } from './free-spin'
import { ownsSession } from './guest'
import { history } from './history'
import { hostedInit, init } from './init'
import { spin } from './spin'
import { serverError, sessionExpired } from './spin-request'

/** Created by AA-009. */
function sendJson(response: ServerResponse, body: unknown) {
  response.writeHead(200, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

type SessionMode = 'local' | 'hosted'

/** Created by AA-009. Modified by AA-027, AA-028, AA-029, AA-040, AA-130. */
export function createGameServer(sessions = createSessionStore(), draw?: IntegerDraw, mode: SessionMode = 'local') {
  return createHttpServer(sessions, { '/spin': spin, '/freespin': freeSpin }, draw, mode)
}

/** Created by AA-029. Modified by AA-040, AA-042, AA-043, AA-099, AA-130, AA-131. */
export function createHttpServer(
  sessions: SessionStore,
  handlers: { '/spin': typeof spin, '/freespin': typeof freeSpin },
  draw?: IntegerDraw,
  mode: SessionMode = 'local',
) {
  const routes: Record<string, typeof init | typeof spin | typeof history> = {
    '/init': init, '/ack': ack, '/history': history, ...handlers,
  }
  // Callback created by AA-009. Modified by AA-027, AA-028, AA-029, AA-040, AA-043, AA-130, AA-131.
  return createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      return sendJson(response, { ok: true })
    }

    const path = request.url
    if (request.method === 'POST' && path && Object.hasOwn(routes, path)) {
      const { host, origin, cookie } = request.headers
      // This Node listener serves HTTP. The local preview preserves the browser-facing Host.
      if (mode === 'hosted' && (!host || origin !== `http://${host}`)) {
        response.writeHead(403).end()
        return
      }
      // Callback created by AA-009.
      const body = await json(request).catch(() => null)
      let reply
      try {
        if (mode === 'hosted' && path === '/init') {
          const opened = hostedInit(body, sessions, cookie)
          if (opened?.setCookie) response.setHeader('Set-Cookie', opened.setCookie)
          reply = opened?.reply
        } else if (mode === 'hosted' && !ownsSession(body, sessions, cookie)) {
          // Check before any route can read history or return a saved reply.
          reply = sessionExpired
        } else {
          reply = await routes[path](body, sessions, draw)
        }
      } catch {
        // Opening a session can fail before a request has a session ID.
        return sendJson(response, serverError)
      }
      if (!reply) {
        response.writeHead(400).end()
        return
      }
      return sendJson(response, reply)
    }

    response.writeHead(404).end()
  })
}
