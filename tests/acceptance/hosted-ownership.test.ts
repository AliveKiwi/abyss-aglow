import { DatabaseSync } from 'node:sqlite'
import { assert, expect, test, vi } from 'vitest'
import { practiceSession } from '../../src/client/session/load'
import { createGameServer } from '../../src/server/http/server'
import { listenForTest } from '../../src/server/http/test-listener'
import { createSessionStore } from '../../src/server/session/open'
import { createSqliteSessionStore } from '../../src/server/storage/sqlite'
import { baseStops } from '../fixtures/base-stops'
import { freeStops } from '../fixtures/free-spin'
import { openGuest, send } from '../fixtures/hosted'
import { scriptedDraw } from '../fixtures/paid-spin'

const expired = { error: { code: 'SESSION_EXPIRED', message: 'Session expired.', retryable: false } }

/** Created by AA-131. */
async function reply(origin: string, path: string, body: unknown, cookie = '') {
  const response = await send(origin, path, body, cookie)
  expect(response.status, path).toBe(200)
  expect(response.headers.has('set-cookie'), path).toBe(false)
  return response.json()
}

// Created by AA-131.
test('another guest cannot spend the owner’s stake or reserve a request ID', async () => {
  const store = createSessionStore()
  const draw = scriptedDraw('base_trigger_3')
  await using server = createGameServer(store, draw, 'hosted')
  const origin = await listenForTest(server)
  const owner = await openGuest(origin)
  const other = await openGuest(origin)
  const { sessionId } = owner.session
  const bet = { sessionId, requestId: 'paid', lineBet: 5 }

  const refused = await reply(origin, '/spin', bet, other.cookie)
  expect(store.findById(sessionId)?.balance).toBe(125_000)
  expect(refused).toEqual(expired)
  expect(draw).not.toHaveBeenCalled()
  expect(store.findById(sessionId)?.replies.size).toBe(0)
  expect((await openGuest(origin, other.cookie)).session).toEqual(other.session)
  expect(await reply(origin, '/spin', bet, owner.cookie)).toMatchObject({ balance: 124_900 })
})

// Created by AA-131.
test('only the owner can recover a lost reply, even when two guests use the same request ID', async () => {
  using db = new DatabaseSync(':memory:')
  const store = createSqliteSessionStore(db)
  const stops = [...baseStops('base_trigger_3'), ...baseStops('base_no_win')]
  let reel = 0
  // Callback created by AA-131.
  await using server = createGameServer(store, () => stops[reel++], 'hosted')
  const origin = await listenForTest(server)
  const owner = await openGuest(origin)
  const other = await openGuest(origin)
  const { sessionId } = owner.session
  const bet = { sessionId, requestId: 'paid', lineBet: 5 }
  const lost = await send(origin, '/spin', bet, owner.cookie)
  expect(lost.status).toBe(200)
  await lost.body!.cancel()
  const saved = store.requests.findReply(sessionId, 'paid')
  assert(saved && 'spin' in saved)
  expect(saved).toMatchObject({ balance: 124_900, round: { freeSpins: { remaining: 10 } } })

  const lookup = vi.spyOn(store.requests, 'findReply')
  expect(await reply(origin, '/spin', bet, other.cookie)).toEqual(expired)
  // All three actions use the same saved-reply store.
  const turn = { sessionId, requestId: 'paid', roundId: saved.round.id }
  for (const path of ['/freespin', '/ack']) {
    expect(await reply(origin, path, turn, other.cookie)).toEqual(expired)
  }
  expect(lookup).not.toHaveBeenCalled()
  const retry = await reply(origin, '/spin', bet, owner.cookie)
  expect(lookup).toHaveBeenCalledWith(sessionId, 'paid')
  expect(retry).toEqual(saved)
  expect(reel).toBe(5)
  expect((await openGuest(origin, owner.cookie)).session.balance).toBe(124_900)
  const ownBet = { ...bet, sessionId: other.session.sessionId }
  const separate = await reply(origin, '/spin', ownBet, other.cookie)
  expect(separate.round.id).not.toBe(retry.round.id)
  expect(separate.round.totalWin).toBe(0)
  expect(reel).toBe(10)
})

// Created by AA-131.
test('only the owner can advance Deep Dive, see its replay and dismiss its summary', async () => {
  using db = new DatabaseSync(':memory:')
  const store = createSqliteSessionStore(db)
  const stops = baseStops('base_trigger_3')
  for (let turn = 1; turn <= 10; turn++) stops.push(...freeStops('free_no_win_no_wild'))
  let reel = 0
  // Callback created by AA-131.
  await using server = createGameServer(store, () => stops[reel++], 'hosted')
  const origin = await listenForTest(server)
  const owner = await openGuest(origin)
  const other = await openGuest(origin)
  const { sessionId } = owner.session
  const paid = await reply(origin, '/spin', { sessionId, requestId: 'paid', lineBet: 5 }, owner.cookie)
  const round = { sessionId, roundId: paid.round.id }

  const first = { ...round, requestId: 'free-1' }
  const blocked = await reply(origin, '/freespin', first, other.cookie)
  expect(blocked).toEqual(expired)
  expect(store.findById(sessionId)?.round?.freeSpins?.remaining).toBe(10)
  for (let turn = 1; turn <= 10; turn++) {
    const body = { ...round, requestId: `free-${turn}` }
    const played = await reply(origin, '/freespin', body, owner.cookie)
    expect(played.round.freeSpins.remaining).toBe(10 - turn)
    expect(played.balance).toBe(turn === 10 ? 125_100 : 124_900)
  }

  const history = vi.spyOn(store, 'history')
  for (const body of [{ sessionId }, round]) {
    expect(await reply(origin, '/history', body, other.cookie)).toEqual(expired)
  }
  expect(history).not.toHaveBeenCalled()
  const seen = { ...round, requestId: 'seen' }
  expect(await reply(origin, '/ack', seen, other.cookie)).toEqual(expired)
  expect((await openGuest(origin, owner.cookie)).session.round?.complete).toBe(true)
  expect(await reply(origin, '/ack', seen, owner.cookie)).toEqual({ requestId: 'seen', balance: 125_100 })
  expect((await openGuest(origin, owner.cookie)).session.round).toBeNull()
  expect(await reply(origin, '/history', { sessionId }, owner.cookie)).toEqual({
    rounds: [{ id: round.roundId, totalBet: 100, totalWin: 200 }],
  })
  const replay = await reply(origin, '/history', round, owner.cookie)
  expect(replay.steps).toHaveLength(11)
  expect(replay.steps.at(-1).round.totalWin).toBe(200)
  expect((await openGuest(origin, other.cookie)).session).toEqual(other.session)
})

// Created by AA-131.
test('missing, ambiguous and expired credentials never create a guest or access a live save', async () => {
  using db = new DatabaseSync(':memory:')
  const store = createSqliteSessionStore(db)
  const draw = scriptedDraw('base_no_win')
  await using server = createGameServer(store, draw, 'hosted')
  const origin = await listenForTest(server)
  const { session, cookie } = await openGuest(origin)
  const bet = { sessionId: session.sessionId, requestId: 'paid', lineBet: 5 }
  for (const invalid of ['', 'theme=dark', '__Host-abyss-guest=bad', cookie + '; ' + cookie]) {
    expect(await reply(origin, '/spin', bet, invalid)).toEqual(expired)
  }
  expect(await reply(origin, '/history', { sessionId: 'expired' }, cookie)).toEqual(expired)
  // Retire the credential while the original session is still in the server's memory.
  db.prepare('UPDATE sessions SET token = ? WHERE sessionId = ?').run('retired', bet.sessionId)
  expect(await reply(origin, '/spin', bet, cookie)).toEqual(expired)
  expect(draw).not.toHaveBeenCalled()
  expect(db.prepare('SELECT count(*) AS n FROM sessions').get()?.n).toBe(1)
})

// Created by AA-131.
test('hosted requests require the game origin before opening or reading a guest, health stays public', async () => {
  const store = createSessionStore()
  await using server = createGameServer(store, undefined, 'hosted')
  const origin = await listenForTest(server)
  const { session, cookie } = await openGuest(origin)
  const open = vi.spyOn(store, 'open')
  const lookup = vi.spyOn(store, 'findByToken')
  const { sessionId } = session
  const turn = { sessionId, requestId: 'turn', roundId: 'round' }
  const actions = {
    '/init': practiceSession,
    '/spin': { sessionId, requestId: 'paid', lineBet: 5 },
    '/freespin': turn, '/ack': turn, '/history': { sessionId },
  }
  for (const [path, body] of Object.entries(actions)) {
    const refused = await send(origin, path, body, cookie, 'https://other.example')
    expect(refused.status, path).toBe(403)
    expect(refused.headers.has('set-cookie')).toBe(false)
    expect(await refused.text()).toBe('')
  }
  for (const source of [null, 'null', origin.replace('http:', 'https:'), 'http://127.0.0.1', origin + '.example']) {
    expect((await send(origin, '/init', practiceSession, '', source)).status).toBe(403)
  }
  const health = await fetch(origin + '/health')
  expect(health.status).toBe(200)
  expect(await health.json()).toEqual({ ok: true })
  expect(health.headers.has('set-cookie')).toBe(false)
  expect(open).not.toHaveBeenCalled()
  expect(lookup).not.toHaveBeenCalled()
})
