import { expect, test, vi } from 'vitest'
import { initReply as reply } from '../../../tests/fixtures/init'
import type { InitRequest } from '../../protocol/init'
import { loadSession } from './load'

const input: InitRequest = {
  sessionToken: 'practice-a',
  gameId: reply.math.id,
  clientVersion: '2.0.0',
}

const expectedError = {
  status: 'error',
  message: 'Something went wrong. No bet was taken. Please try again.',
}

// Created by AA-010.
test('a math mismatch returns only the generic error even if the client version matches', async () => {
  const mismatch = { ...reply, math: { ...reply.math, version: input.clientVersion } }
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(mismatch))

  const result = await loadSession(input, request)

  expect(result).toStrictEqual(expectedError)
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/init', expect.anything())
})

// Created by AA-010.
test('POST /api/init returns a ready session when the bundled math matches', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(reply))

  const result = await loadSession(input, request)

  expect(request).toHaveBeenCalledExactlyOnceWith('/api/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  expect(result).toStrictEqual({ status: 'ready', session: reply })
})

// Created by AA-010.
test.each([
  // Callback created by AA-010.
  ['missing math', async () => Response.json({ ...reply, math: undefined })],
  // Callback created by AA-010.
  ['an HTTP error', async () => Response.json(reply, { status: 500 })],
  // Callback created by AA-010.
  ['invalid JSON', async () => new Response('invalid')],
  // Callback created by AA-010.
  ['a network failure', async () => { throw new TypeError('Failed to fetch') }],
])('loading stops on %s', async (_, request) => {
  expect(await loadSession(input, request)).toStrictEqual(expectedError)
})
