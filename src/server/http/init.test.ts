import { DatabaseSync } from 'node:sqlite'
import { assert, expect, test, vi } from 'vitest'
import type { InitRequest } from '../../protocol/init'
import { playPaidSpin } from '../rounds/paid'
import { createSessionStore } from '../session/open'
import { createSqliteSessionStore } from '../storage/sqlite'
import { init } from './init'
import { createGameServer } from './server'
import { listenForTest } from './test-listener'

const sample: InitRequest = { sessionToken: 'token-a', gameId: 'abyss-aglow', clientVersion: '1.0.0' }

/** Created by AA-009. */
function postInit(origin: string, body = JSON.stringify(sample)) {
  return fetch(`${origin}/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
}

// Created by AA-009.
test('POST /init returns the public startup settings for a new session', async () => {
  await using server = createGameServer()
  const origin = await listenForTest(server)
  const response = await postInit(origin)

  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('application/json')
  expect(await response.json()).toStrictEqual({
    sessionId: expect.stringMatching(/\S/),
    currency: { code: 'USD', symbol: '$', minorUnits: 2, symbolBefore: true },
    balance: 125_000,
    bet: {
      lines: 20,
      lineBetLevels: [1, 2, 3, 4, 5, 10, 15, 20, 25, 50, 100, 150, 200, 250, 500],
      defaultLineBetIndex: 4,
    },
    math: { id: 'abyss-aglow', version: '1.0.0', rtp: '96.06%' },
    settings: {
      minSpinTimeMs: 0,
      autoplayAllowed: true,
      quickSpinAllowed: true,
      slamStopAllowed: true,
      celebrateWinsBelowBet: true,
    },
    round: null,
  })
})

// Created by AA-009.
test('POST /init reopens the same session and separates different tokens', async () => {
  let nextId = 1
  // Callback created by AA-009.
  const sessions = createSessionStore(() => `s-${nextId++}`)
  await using server = createGameServer(sessions)
  const origin = await listenForTest(server)

  const first = await postInit(origin)
  expect(await first.json()).toMatchObject({ sessionId: 's-1', balance: 125_000 })

  sessions.open(sample.sessionToken).balance = 124_900
  const reopened = await postInit(origin)
  expect(await reopened.json()).toMatchObject({ sessionId: 's-1', balance: 124_900 })

  const other = await postInit(origin, JSON.stringify({ ...sample, sessionToken: 'token-b' }))
  expect(await other.json()).toMatchObject({ sessionId: 's-2', balance: 125_000 })
})

// Created by AA-043.
test('POST /init reports a failed session insert and can retry when storage is writable', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  await using server = createGameServer(sessions)
  const origin = await listenForTest(server)
  db.exec('PRAGMA query_only = ON')
  const failed = await postInit(origin)
  expect(failed.status).toBe(200)
  expect(await failed.json()).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })

  db.exec('PRAGMA query_only = OFF')
  const retry = await postInit(origin)
  expect(await retry.json()).toMatchObject({ balance: 125_000, round: null })
})

// Created by AA-026.
test('init returns a snapshot of the open round for its session only', () => {
  const sessions = createSessionStore()
  const session = sessions.open(sample.sessionToken)
  const stops = [46, 3, 13, 47, 35]
  let reel = 0
  // Callback created by AA-026.
  playPaidSpin(session, 5, () => stops[reel++])

  const reply = init(sample, sessions)
  assert(reply?.round?.freeSpins)
  expect(reply.balance).toBe(124_900)
  expect(reply.round.spins[0].stops).toEqual(stops)
  expect(init({ ...sample, sessionToken: 'token-b' }, sessions)?.round).toBeNull()

  reply.round.freeSpins.remaining = 0
  reply.round.spins[0].window[0][0] = 'A'
  expect(session.round?.freeSpins?.remaining).toBe(10)
  expect(session.round?.spins[0].window[0][0]).toBe('SC')
})

// Created by AA-009.
test.each([
  ['malformed JSON', '{'],
  ['a blank token', JSON.stringify({ ...sample, sessionToken: ' ' })],
  ['a different game', JSON.stringify({ ...sample, gameId: 'other-game' })],
  ['a missing client version', JSON.stringify({ ...sample, clientVersion: undefined })],
])('POST /init rejects %s before opening a session', async (_, body) => {
  const sessions = createSessionStore()
  const open = vi.spyOn(sessions, 'open')
  await using server = createGameServer(sessions)
  const origin = await listenForTest(server)

  const response = await postInit(origin, body)
  expect(response.status).toBe(400)
  expect(open).not.toHaveBeenCalled()
})
