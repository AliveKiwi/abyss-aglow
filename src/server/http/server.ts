import { createServer, type RequestListener, type ServerResponse } from 'node:http'
import { json } from 'node:stream/consumers'
import type { IntegerDraw } from '../rounds/stops'
import { createSessionStore, type SessionStore } from '../session/open'
import { ack } from './ack'
import { freeSpin } from './free-spin'
import { ownsSession } from './guest'
import { history } from './history'
import { hostedInit, init } from './init'
import { clientAddress, createTrafficLimits, hostedTimeouts, readHostedBody } from './limits'
import { spin } from './spin'
import { serverError, sessionExpired } from './spin-request'

/** Created by AA-009. */
function sendJson(response: ServerResponse, body: unknown) {
  response.writeHead(200, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

type SessionMode = 'local' | 'hosted' | { origin: string }

/** Created by AA-132. */
function busy(response: ServerResponse, seconds: number) {
  response.writeHead(429, { 'Retry-After': seconds, Connection: 'close' }).end()
}

/** Created by AA-009. Modified by AA-027, AA-028, AA-029, AA-040, AA-130, AA-133. */
export function createGameServer(
  sessions = createSessionStore(), draw?: IntegerDraw, mode: SessionMode = 'local', serveFile?: RequestListener,
) {
  return createHttpServer(sessions, { '/spin': spin, '/freespin': freeSpin }, draw, mode, serveFile)
}

/** Created by AA-029. Modified by AA-040, AA-042, AA-043, AA-099, AA-130, AA-131, AA-132, AA-133. */
export function createHttpServer(
  sessions: SessionStore,
  handlers: { '/spin': typeof spin, '/freespin': typeof freeSpin },
  draw?: IntegerDraw,
  mode: SessionMode = 'local',
  serveFile?: RequestListener,
) {
  const routes: Record<string, typeof init | typeof spin | typeof history> = {
    '/init': init, '/ack': ack, '/history': history, ...handlers,
  }
  const limits = mode === 'local' ? null : createTrafficLimits()
  // Callback created by AA-009. Modified by AA-027, AA-028, AA-029, AA-040, AA-043, AA-130, AA-131, AA-132, AA-133.
  return createServer(limits ? hostedTimeouts : {}, async (request, response) => {
    if (serveFile) {
      if (!request.url?.startsWith('/api/')) return serveFile(request, response)
      request.url = request.url.slice('/api'.length)
    }
    if (limits) response.setHeader('Cache-Control', 'private, no-store')
    if (request.method === 'GET' && request.url === '/health') {
      return sendJson(response, { ok: true })
    }

    const path = request.url
    if (request.method === 'POST' && path && Object.hasOwn(routes, path)) {
      const { host, origin, cookie } = request.headers
      // Only the local HTTP preview derives its origin from the browser-facing Host.
      const expected = typeof mode === 'object' ? mode.origin : `http://${host}`
      if (limits && (!host || origin !== expected)) {
        response.writeHead(403).end()
        return
      }
      const address = clientAddress(request)
      let body: unknown
      if (limits) {
        const retryAfter = limits.request(address)
        if (retryAfter) return busy(response, retryAfter)
        const stream = request.iterator({ destroyOnReturn: false })
        const read = await readHostedBody(stream, request.headers['content-length'])
        if (read.status) {
          response.writeHead(read.status, { Connection: 'close' }).end()
          return
        }
        body = read.body
      } else {
        // Callback created by AA-009.
        body = await json(request).catch(() => null)
      }
      let reply
      try {
        if (limits && path === '/init') {
          // Callback created by AA-132.
          const opened = hostedInit(body, sessions, cookie, () => limits.guest(address))
          if (opened?.retryAfter) return busy(response, opened.retryAfter)
          if (opened?.setCookie) response.setHeader('Set-Cookie', opened.setCookie)
          reply = opened?.reply
        } else if (limits && !ownsSession(body, sessions, cookie)) {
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
