import { expect, test, vi } from 'vitest'
import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { InitReply, InitRequest } from '../../protocol/init'
import { loadSession } from './load'

const input: InitRequest = {
  sessionToken: 'practice-a',
  gameId: gameData.game.id,
  clientVersion: '2.0.0',
}

const { lines, lineBetLevels, defaultLineBetIndex } = gameData.bet
const reply: InitReply = {
  sessionId: 's-1',
  currency: { code: 'USD', symbol: '$', minorUnits: 2, symbolBefore: true },
  balance: 125_000,
  bet: { lines, lineBetLevels, defaultLineBetIndex },
  math: { id: input.gameId, version: gameData.game.mathVersion, rtp: gameData.game.theoreticalRtp },
  settings: {
    minSpinTimeMs: 0,
    autoplayAllowed: true,
    quickSpinAllowed: true,
    slamStopAllowed: true,
    celebrateWinsBelowBet: true,
  },
  round: null,
}

const expectedError = {
  status: 'error',
  message: 'Something went wrong. No bet was taken. Please try again.',
}

test('a math mismatch returns only the generic error even if the client version matches', async () => {
  const mismatch = { ...reply, math: { ...reply.math, version: input.clientVersion } }
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(mismatch))

  const result = await loadSession(input, request)

  expect(result).toStrictEqual(expectedError)
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/init', expect.anything())
})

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

test.each([
  ['missing math', async () => Response.json({ ...reply, math: undefined })],
  ['an HTTP error', async () => Response.json(reply, { status: 500 })],
  ['invalid JSON', async () => new Response('invalid')],
  ['a network failure', async () => { throw new TypeError('Failed to fetch') }],
])('loading stops on %s', async (_, request) => {
  expect(await loadSession(input, request)).toStrictEqual(expectedError)
})
