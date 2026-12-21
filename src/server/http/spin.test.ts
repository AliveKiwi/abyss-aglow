import { expect, test, vi } from 'vitest'
import { anglerWin, scriptedDraw } from '../../../tests/fixtures/paid-spin'
import type { SpinRequest } from '../../protocol/spin'
import { createSessionStore } from '../session/open'
import { createGameServer } from './server'
import { listenForTest } from './test-listener'

const startup = { sessionToken: 'token-a', gameId: 'abyss-aglow', clientVersion: '1.0.0' }
const bet: SpinRequest = { sessionId: 's-8f2c', requestId: 'c1f0a2', lineBet: 5 }

/** Created by AA-027. */
function post(origin: string, path: string, body: unknown) {
  return fetch(origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// Created by AA-027.
test('POST /spin returns the Angler win on line 16 and saves the new balance', async () => {
  const draw = scriptedDraw('base_wild_substitutes')
  // Callback created by AA-027.
  const sessions = createSessionStore(() => bet.sessionId)
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)
  const opened = await post(origin, '/init', startup)
  expect(await opened.json()).toMatchObject({ sessionId: bet.sessionId, balance: 125_000 })

  const response = await post(origin, '/spin', bet)

  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('application/json')
  expect(await response.json()).toStrictEqual({ requestId: bet.requestId, ...anglerWin })
  expect(draw).toHaveBeenCalledTimes(5)
  const reopened = await post(origin, '/init', startup)
  expect(await reopened.json()).toMatchObject({ balance: 124_950, round: null })
})

// Created by AA-027.
test.each(['expired', startup.sessionToken])('POST /spin refuses an unknown session ID %s', async sessionId => {
  const sessions = createSessionStore()
  const player = sessions.open(startup.sessionToken)
  const open = vi.spyOn(sessions, 'open')
  // Callback created by AA-027.
  const draw = vi.fn(() => 0)
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const response = await post(origin, '/spin', { ...bet, sessionId })

  expect(response.status).toBe(200)
  expect(await response.json()).toStrictEqual({
    error: { code: 'SESSION_EXPIRED', message: expect.stringMatching(/\S/), retryable: false },
  })
  expect(open).not.toHaveBeenCalled()
  expect(draw).not.toHaveBeenCalled()
  expect(player.balance).toBe(125_000)
})

// Created by AA-027.
test('POST /spin keeps a 10-cent line bet in its own session while free spins remain', async () => {
  const sessions = createSessionStore()
  const other = sessions.open('other')
  const player = sessions.open(startup.sessionToken)
  const draw = scriptedDraw('base_trigger_3')
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const request = { sessionId: player.sessionId, requestId: 'dive', lineBet: 10 }
  const first = await post(origin, '/spin', request)
  expect(await first.json()).toMatchObject({
    requestId: 'dive',
    balance: 124_800,
    round: {
      lineBet: 10, totalBet: 200, totalWin: 400, complete: false, freeSpins: { remaining: 10 },
    },
    spin: { stops: [46, 3, 13, 47, 35], scatter: { pay: 40, amount: 400 }, win: 400 },
  })

  const second = await post(origin, '/spin', { ...request, requestId: 'another' })
  expect(await second.json()).toMatchObject({ error: { code: 'ROUND_IN_PROGRESS', retryable: false } })
  expect(draw).toHaveBeenCalledTimes(5)
  expect(player.balance).toBe(124_800)
  expect(other.balance).toBe(125_000)
})

// Created by AA-027.
test.each([
  { lineBet: 6, balance: 125_000, code: 'INVALID_BET' },
  { lineBet: 5, balance: 99, code: 'INSUFFICIENT_FUNDS' },
])('POST /spin passes through $code without drawing or charging', async ({ lineBet, balance, code }) => {
  // Callback created by AA-027.
  const sessions = createSessionStore(() => bet.sessionId)
  const player = sessions.open(startup.sessionToken)
  player.balance = balance
  // Callback created by AA-027.
  const draw = vi.fn(() => 0)
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const response = await post(origin, '/spin', { ...bet, lineBet })

  expect(response.status).toBe(200)
  expect(await response.json()).toStrictEqual({
    error: { code, message: expect.stringMatching(/\S/), retryable: false },
  })
  expect(draw).not.toHaveBeenCalled()
  expect(player.balance).toBe(balance)
})

// Created by AA-027.
test.each([
  ['a null body', null],
  ['a missing session ID', { ...bet, sessionId: undefined }],
  ['a blank request ID', { ...bet, requestId: '  ' }],
  ['a text bet', { ...bet, lineBet: '5' }],
  ['client-selected stops', { ...bet, stops: [34, 14, 21, 35, 36] }],
])('POST /spin rejects %s before play', async (_, body) => {
  // Callback created by AA-027.
  const sessions = createSessionStore(() => bet.sessionId)
  const player = sessions.open(startup.sessionToken)
  // Callback created by AA-027.
  const draw = vi.fn(() => 0)
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const response = await post(origin, '/spin', body)

  expect(response.status).toBe(400)
  expect(draw).not.toHaveBeenCalled()
  expect(player.balance).toBe(125_000)
})

// Created by AA-027.
test('POST /spin returns SERVER_ERROR without taking a stake if the draw fails', async () => {
  // Callback created by AA-027.
  const sessions = createSessionStore(() => bet.sessionId)
  const player = sessions.open(startup.sessionToken)
  /** Created by AA-027. */
  const draw = () => { throw new Error('Draw failed') }

  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)
  const response = await post(origin, '/spin', bet)

  expect(response.status).toBe(200)
  expect(await response.json()).toStrictEqual({
    error: { code: 'SERVER_ERROR', message: expect.stringMatching(/\S/), retryable: true },
  })
  expect(player.balance).toBe(125_000)
})
