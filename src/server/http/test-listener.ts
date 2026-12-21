import { once } from 'node:events'
import type { Server } from 'node:http'

/** Created by AA-009. */
export async function listenForTest(server: Server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP port')
  return `http://127.0.0.1:${address.port}`
}

/** Created by AA-027. Modified by AA-040. */
export function post(origin: string, path: string, body: unknown) {
  return fetch(origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
