import { createServer, type ServerResponse } from 'node:http'
import { json } from 'node:stream/consumers'
import type { IntegerDraw } from '../rounds/stops'
import { createSessionStore, type SessionStore } from '../session/open'
import { init } from './init'
import { spin } from './spin'

function sendJson(response: ServerResponse, body: unknown) {
  response.writeHead(200, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

export function createGameServer(sessions = createSessionStore(), draw?: IntegerDraw) {
  return createHttpServer(sessions, spin, draw)
}

export function createHttpServer(sessions: SessionStore, handleSpin: typeof spin, draw?: IntegerDraw) {
  return createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      return sendJson(response, { ok: true })
    }

    if (request.method === 'POST' && (request.url === '/init' || request.url === '/spin')) {
      const body = await json(request).catch(() => null)
      const reply = request.url === '/init'
        ? init(body, sessions)
        : await handleSpin(body, sessions, draw)
      if (!reply) {
        response.writeHead(400).end()
        return
      }
      return sendJson(response, reply)
    }

    response.writeHead(404).end()
  })
}
