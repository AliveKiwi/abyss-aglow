import { once } from 'node:events'
import { createServer } from 'node:http'
import { expect, test } from 'vitest'
import { handleRequest } from './health'

test('GET /health returns 200 and confirms the server is healthy', async () => {
  await using server = createServer(handleRequest)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP port')

  const response = await fetch(`http://127.0.0.1:${address.port}/health`)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ ok: true })
})
