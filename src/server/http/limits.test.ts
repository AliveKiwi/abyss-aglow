import { once } from 'node:events'
import { request } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, vi } from 'vitest'
import { baseStops } from '../../../tests/fixtures/base-stops'
import { freeStops } from '../../../tests/fixtures/free-spin'
import { openGuest, send } from '../../../tests/fixtures/hosted'
import { scriptedDraw } from '../../../tests/fixtures/paid-spin'
import { createSessionStore } from '../session/open'
import { createSqliteSessionStore } from '../storage/sqlite'
import { clientAddress, createTrafficLimits, readHostedBody } from './limits'
import { createGameServer } from './server'
import { listenForTest } from './test-listener'

const startup = { gameId: 'abyss-aglow', clientVersion: '1.0.0' }

/** A write before end() makes Node send chunks without a Content-Length. Created by AA-132. */
async function chunkedSpin(origin: string, cookie: string, body: string) {
  const upload = request(origin + '/spin', {
    method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' },
  })
  const pending = once(upload, 'response')
  upload.write(body.slice(0, 4096))
  upload.end(body.slice(4096))
  const [response] = await pending
  response.resume()
  return response.statusCode
}

// Created by AA-132.
test('hosted startup counts UTF-8 bytes and refuses a save above 4096 bytes', async () => {
  const sessions = createSessionStore()
  const open = vi.spyOn(sessions, 'open')
  await using server = createGameServer(sessions, undefined, 'hosted')
  const origin = await listenForTest(server)
  const body = JSON.stringify({ ...startup, label: '¢' }).padEnd(4096)
  expect(Buffer.byteLength(body)).toBe(4097)
  const headers = { Origin: origin, 'Content-Type': 'application/json' }
  const large = await fetch(origin + '/init', { method: 'POST', headers, body })
  expect(large.status).toBe(413)
  expect(large.headers.has('set-cookie')).toBe(false)
  expect(open).not.toHaveBeenCalled()
  const fits = await fetch(origin + '/init', { method: 'POST', headers, body: body.slice(0, -1) })
  expect(fits.status).toBe(200)
  expect(open).toHaveBeenCalledTimes(1)
})

// Created by AA-132.
test('a chunked spin crossing the byte limit never reaches the reels or history', async () => {
  using db = new DatabaseSync(':memory:')
  const draw = scriptedDraw('base_no_win')
  const store = createSqliteSessionStore(db)
  await using server = createGameServer(store, draw, 'hosted')
  const origin = await listenForTest(server)
  const { session, cookie } = await openGuest(origin)
  const bet = { sessionId: session.sessionId, requestId: 'paid', lineBet: 5 }
  expect(await chunkedSpin(origin, cookie, JSON.stringify(bet).padEnd(4097))).toBe(413)
  expect(draw).not.toHaveBeenCalled()
  expect(store.findById(bet.sessionId)?.balance).toBe(125_000)
  expect(store.requests.findReply(bet.sessionId, 'paid')).toBeUndefined()
  expect(store.history(bet.sessionId, undefined)).toEqual({ rounds: [] })
})

// Created by AA-132.
test('five guest starts per minute still allow a returning guest and ignore supplied forwarding headers', async () => {
  using clock = vi.spyOn(Date, 'now').mockReturnValue(0)
  const sessions = createSessionStore()
  const open = vi.spyOn(sessions, 'open')
  await using server = createGameServer(sessions, undefined, 'hosted')
  const origin = await listenForTest(server)
  const first = await openGuest(origin)
  for (let count = 2; count <= 5; count++) await openGuest(origin)
  const sixth = await fetch(origin + '/init', {
    method: 'POST', body: JSON.stringify(startup),
    headers: {
      Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.2',
      'X-Forwarded-For': '192.0.2.3', 'X-Real-IP': '192.0.2.4', Forwarded: 'for=192.0.2.5',
      Cookie: '__Host-abyss-guest=' + 'a'.repeat(64),
    },
  })
  expect(sixth.status).toBe(429)
  expect(sixth.headers.get('retry-after')).toBe('60')
  expect(sixth.headers.has('set-cookie')).toBe(false)
  expect((await openGuest(origin, first.cookie)).session).toEqual(first.session)
  clock.mockReturnValue(59_999)
  const early = await send(origin, '/init', startup)
  expect(early.status).toBe(429)
  expect(early.headers.get('retry-after')).toBe('1')
  expect(open).toHaveBeenCalledTimes(5)
  clock.mockReturnValue(60_000)
  await openGuest(origin)
  expect(open).toHaveBeenCalledTimes(6)
})

// Created by AA-132.
test('request 31 waits without charging, then one paid spin and ten free spins settle once', async () => {
  using clock = vi.spyOn(Date, 'now').mockReturnValue(0)
  using db = new DatabaseSync(':memory:')
  const store = createSqliteSessionStore(db)
  const stops = baseStops('base_trigger_3')
  for (let turn = 1; turn <= 10; turn++) stops.push(...freeStops('free_no_win_no_wild'))
  let reel = 0
  // Callback created by AA-132.
  await using server = createGameServer(store, () => stops[reel++], 'hosted')
  const origin = await listenForTest(server)
  const { session, cookie } = await openGuest(origin)
  const { sessionId } = session
  const bet = { sessionId, requestId: 'paid', lineBet: 5 }
  for (let count = 2; count <= 30; count++) {
    const list = await send(origin, '/history', { sessionId }, cookie)
    expect(await list.json()).toEqual({ rounds: [] })
  }
  const refused = await send(origin, '/spin', bet, cookie)
  expect(refused.status).toBe(429)
  expect(refused.headers.get('retry-after')).toBe('10')
  expect(refused.headers.get('cache-control')).toContain('no-store')
  const health = await fetch(origin + '/health')
  expect(health.status).toBe(200)
  expect(await health.json()).toEqual({ ok: true })
  clock.mockReturnValue(9_999)
  expect((await send(origin, '/spin', bet, cookie)).status).toBe(429)
  expect(reel).toBe(0)
  expect(store.findById(sessionId)?.balance).toBe(125_000)
  expect(store.requests.findReply(sessionId, 'paid')).toBeUndefined()
  expect(db.prepare('SELECT count(*) AS n FROM round_log').get()?.n).toBe(0)

  clock.mockReturnValue(10_000)
  const paid = await (await send(origin, '/spin', bet, cookie)).json()
  expect(paid).toMatchObject({ balance: 124_900, round: { freeSpins: { remaining: 10 } } })
  expect(await (await send(origin, '/spin', bet, cookie)).json()).toEqual(paid)
  expect(reel).toBe(5)
  const roundId = paid.round.id
  for (let turn = 1; turn <= 10; turn++) {
    const body = { sessionId, roundId, requestId: `free-${turn}` }
    const step = await (await send(origin, '/freespin', body, cookie)).json()
    expect(step.balance).toBe(turn < 10 ? 124_900 : 125_100)
  }
  const seen = await send(origin, '/ack', { sessionId, roundId, requestId: 'seen' }, cookie)
  expect(await seen.json()).toEqual({ requestId: 'seen', balance: 125_100 })
  const replay = await send(origin, '/history', { sessionId, roundId }, cookie)
  expect((await replay.json()).steps).toHaveLength(11)
})

// Created by AA-132.
test('hosted replies keep guest data and errors out of caches', async () => {
  await using server = createGameServer(undefined, scriptedDraw('base_no_win'), 'hosted')
  const origin = await listenForTest(server)
  const start = await send(origin, '/init', startup)
  const { sessionId } = await start.json()
  const cookie = start.headers.get('set-cookie')!.split(';')[0]
  const bet = { sessionId, requestId: 'paid', lineBet: 5 }
  for (const response of [
    start, await send(origin, '/spin', bet, cookie), await send(origin, '/history', { sessionId }, cookie),
    await send(origin, '/spin', bet), await send(origin, '/init', null),
  ]) {
    expect(response.headers.get('cache-control')).toContain('no-store')
  }
})

// Created by AA-132.
test('hosted connections have deadlines for headers and the complete request', async () => {
  await using server = createGameServer(undefined, undefined, 'hosted')
  await listenForTest(server)
  expect(server.headersTimeout).toBe(5_000)
  expect(server.requestTimeout).toBe(10_000)
})

// Created by AA-132.
test('reading stops on the first excess byte, even without a declared length', async () => {
  const extra = vi.fn()
  /** Created by AA-132. */
  async function* chunks() {
    yield new Uint8Array(4096)
    yield new Uint8Array(1)
    extra()
  }
  expect(await readHostedBody(chunks())).toEqual({ status: 413 })
  expect(extra).not.toHaveBeenCalled()
})

// Created by AA-132.
test('only a direct incoming Worker request can supply the Cloudflare address', () => {
  const headers = new Headers({ 'CF-Connecting-IP': '192.0.2.1', 'X-Forwarded-For': '192.0.2.2' })
  expect(clientAddress({ headers })).toBe('unknown')
  const incoming = { cf: { colo: 'TEST' }, headers }
  expect(clientAddress(incoming)).toBe('192.0.2.1')
  headers.set('CF-Worker', 'example.com')
  expect(clientAddress(incoming)).toBe('unknown')
  headers.delete('CF-Worker')
  headers.set('CF-Connecting-IP', '192.0.2.3, 192.0.2.4')
  expect(clientAddress(incoming)).toBe('unknown')
  headers.delete('CF-Connecting-IP')
  expect(clientAddress(incoming)).toBe('unknown')
})

// Created by AA-132.
test('a full counter table keeps active limits and reuses expired slots', () => {
  using clock = vi.spyOn(Date, 'now').mockReturnValue(0)
  const limits = createTrafficLimits()
  for (let i = 0; i < 4096; i++) expect(limits.request(String(i))).toBe(0)
  expect(limits.request('new')).toBe(10)
  clock.mockReturnValue(9_999)
  expect(limits.request('new')).toBe(1)
  expect(limits.request('0')).toBe(0)
  clock.mockReturnValue(10_000)
  expect(limits.request('new')).toBe(0)
  for (let i = 1; i <= 30; i++) expect(limits.request('0')).toBe(0)
  expect(limits.request('0')).toBe(10)
  expect(limits.request('new')).toBe(0)
})
