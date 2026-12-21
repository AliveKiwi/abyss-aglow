import { expect, test } from 'vitest'
import { createGameServer } from './server'
import { listenForTest } from './test-listener'

// Created by AA-003. Modified by AA-009.
test('GET /health returns 200 and confirms the server is healthy', async () => {
  await using server = createGameServer()
  const origin = await listenForTest(server)

  const response = await fetch(`${origin}/health`)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ ok: true })
})
