import { DatabaseSync } from 'node:sqlite'
import { expect, test } from 'vitest'
import { practiceSession } from '../../src/client/session/load'
import { createGameServer } from '../../src/server/http/server'
import { listenForTest } from '../../src/server/http/test-listener'
import { createSessionStore } from '../../src/server/session/open'
import { createSqliteSessionStore } from '../../src/server/storage/sqlite'
import { scriptedDraw } from '../fixtures/paid-spin'

// The browser's /api prefix has already been removed at this listener.
/** Created by AA-130. */
async function send(origin: string, path: string, body: unknown, cookie = '') {
  return fetch(origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(body),
  })
}

/** Created by AA-130. */
async function openGuest(origin: string, cookie = '', body: unknown = practiceSession) {
  const response = await send(origin, '/init', body, cookie)
  expect(response.status).toBe(200)
  const header = response.headers.get('set-cookie')
  return { session: await response.json(), cookie: header?.split(';')[0] ?? cookie, header }
}

// Created by AA-130.
test('two guests sending practice-a keep separate balances and only the first resumes Deep Dive', async () => {
  using db = new DatabaseSync(':memory:')
  const store = createSqliteSessionStore(db)
  await using server = createGameServer(store, scriptedDraw('base_trigger_3'), 'hosted')
  const origin = await listenForTest(server)
  const first = await openGuest(origin)
  expect(first.session).toMatchObject({ balance: 125_000, round: null })

  const sessionId = first.session.sessionId
  const spin = await send(origin, '/spin', { sessionId, requestId: 'paid', lineBet: 5 }, first.cookie)
  const paid = await spin.json()
  expect(paid).toMatchObject({
    balance: 124_900, round: { totalBet: 100, totalWin: 200, freeSpins: { remaining: 10 } },
  })

  const second = await openGuest(origin)
  expect(second.session.balance).toBe(125_000)
  expect(second.session.round).toBeNull()
  expect(second.session.sessionId).not.toBe(sessionId)
  expect(second.cookie).not.toBe(first.cookie)

  const resumed = await openGuest(origin, first.cookie)
  expect(resumed.session).toMatchObject({
    sessionId, balance: 124_900, round: { ...paid.round, spins: [paid.spin] },
  })
  expect(resumed.header).toBeNull()
  expect((await openGuest(origin, second.cookie)).session).toEqual(second.session)

  // A new store has an empty in-memory cache, but can still find the saved round.
  await using reopened = createGameServer(createSqliteSessionStore(db), undefined, 'hosted')
  const restarted = await listenForTest(reopened)
  expect((await openGuest(restarted, first.cookie)).session).toEqual(resumed.session)
  const stored = db.prepare('SELECT token FROM sessions WHERE sessionId = ?').get(sessionId)
  expect(stored?.token).not.toContain(first.cookie.split('=')[1])

  const cleared = await openGuest(origin)
  expect(cleared.session).toMatchObject({ balance: 125_000, round: null })
  expect(cleared.session.sessionId).not.toBe(sessionId)
  expect(cleared.session.sessionId).not.toBe(second.session.sessionId)
})

// Created by AA-130.
test('the hosted cookie is private and a body cannot choose or replace the returning guest', async () => {
  const store = createSessionStore()
  store.open('practice-a').balance = 999
  await using server = createGameServer(store, undefined, 'hosted')
  const origin = await listenForTest(server)
  const first = await openGuest(origin)
  expect(first.session.balance).toBe(125_000)
  expect(first.cookie).toMatch(/^__Host-abyss-guest=[a-f0-9]{64}$/)
  expect(first.header?.split('; ').slice(1).sort()).toEqual(['HttpOnly', 'Path=/', 'SameSite=Lax', 'Secure'])
  const token = first.cookie.split('=')[1]
  expect(JSON.stringify(first.session)).not.toContain(token)
  expect(store.findByToken(token)).toBeUndefined()

  const forged = { ...practiceSession, sessionToken: token, sessionId: first.session.sessionId }
  const other = await openGuest(origin, '', forged)
  expect(other.session.sessionId).not.toBe(first.session.sessionId)
  expect((await openGuest(origin, other.cookie, forged)).session).toEqual(other.session)
  const { gameId, clientVersion } = practiceSession
  expect((await openGuest(origin, first.cookie, { gameId, clientVersion })).session).toEqual(first.session)
})

// Created by AA-130.
test('unknown or ambiguous cookies cannot establish a guest identity chosen by the caller', async () => {
  await using server = createGameServer(undefined, undefined, 'hosted')
  const origin = await listenForTest(server)
  const invented = '__Host-abyss-guest=' + 'a'.repeat(64)
  const first = await openGuest(origin, invented)
  expect(first.cookie).not.toBe(invented)
  expect((await openGuest(origin, invented)).session.sessionId).not.toBe(first.session.sessionId)
  const duplicates = await openGuest(origin, first.cookie + '; ' + invented)
  expect(duplicates.session.sessionId).not.toBe(first.session.sessionId)
  const malformed = await openGuest(origin, '__Host-abyss-guest=practice-a')
  expect(malformed.cookie).toMatch(/^__Host-abyss-guest=[a-f0-9]{64}$/)
  expect((await openGuest(origin, 'theme=dark; ' + first.cookie)).session).toEqual(first.session)
})

// Created by AA-130.
test('invalid startup and a failed save never issue a guest cookie', async () => {
  using db = new DatabaseSync(':memory:')
  await using server = createGameServer(createSqliteSessionStore(db), undefined, 'hosted')
  const origin = await listenForTest(server)
  for (const body of [null, { ...practiceSession, gameId: 'other' }, { ...practiceSession, clientVersion: '' }]) {
    const refused = await send(origin, '/init', body)
    expect(refused.status).toBe(400)
    expect(refused.headers.has('set-cookie')).toBe(false)
  }
  expect(db.prepare('SELECT count(*) AS n FROM sessions').get()?.n).toBe(0)

  db.exec('PRAGMA query_only = ON')
  const failed = await openGuest(origin)
  expect(failed.session.error.code).toBe('SERVER_ERROR')
  expect(failed.header).toBeNull()
  db.exec('PRAGMA query_only = OFF')
  expect((await openGuest(origin)).header).not.toBeNull()
})
