import { createServer, type ServerResponse } from 'node:http'
import { json } from 'node:stream/consumers'
import { createSessionStore } from '../session/open'
import { init } from './init'

function sendJson(response: ServerResponse, body: unknown) {
  response.writeHead(200, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

export function createGameServer(sessions = createSessionStore()) {
  return createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      return sendJson(response, { ok: true })
    }

    if (request.method === 'POST' && request.url === '/init') {
      const body = await json(request).catch(() => null)
      const reply = init(body, sessions)
      if (!reply) {
        response.writeHead(400).end()
        return
      }
      return sendJson(response, reply)
    }

    response.writeHead(404).end()
  })
}
