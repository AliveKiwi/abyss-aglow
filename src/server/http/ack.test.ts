import { expect, test, vi } from 'vitest'
import { baseStops } from '../../../tests/fixtures/base-stops'
import qa from '../../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { trackBalance } from '../../../tests/fixtures/track-balance'
import type { AckRequest } from '../../protocol/spin'
import { createSessionStore } from '../session/open'
import { createGameServer } from './server'
import { listenForTest, post } from './test-listener'

const startup = { sessionToken: 'diver', gameId: 'abyss-aglow', clientVersion: '1.0.0' }
// Callback created by AA-042.
const aces = qa.scenarios.find(scenario => scenario.id === 'free_two_wilds_win')!.stops
// Callback created by AA-042.
const quiet = qa.scenarios.find(scenario => scenario.id === 'free_no_win_no_wild')!.stops
const feature = [baseStops('base_trigger_3'), aces, ...Array<number[]>(9).fill(quiet)]

/** Created by AA-042. */
function drawFrom(screens: number[][]) {
  const stops = screens.flat()
  let reel = 0
  // Callback created by AA-042.
  return vi.fn(() => stops[reel++])
}

/** Created by AA-042. */
async function send(origin: string, path: string, body: unknown) {
  const response = await post(origin, path, body)
  expect(response.status).toBe(200)
  return response.json()
}

/** Created by AA-042. */
async function finishFeature(origin: string, name: string): Promise<AckRequest> {
  const { sessionId } = await send(origin, '/init', startup)
  const paid = await send(origin, '/spin', { sessionId, requestId: name, lineBet: 5 })
  const roundId = paid.round.id
  for (let index = 1; index <= 10; index++) {
    await send(origin, '/freespin', { sessionId, roundId, requestId: `${name}-${index}` })
  }
  return { sessionId, roundId, requestId: `seen-${name}` }
}

// Created by AA-042.
test('POST /ack clears the finished round from /init without another payout or draw', async () => {
  const sessions = createSessionStore()
  const draw = drawFrom(feature)
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)
  const seen = await finishFeature(origin, 'first')
  const before = await send(origin, '/init', startup)
  expect(before).toMatchObject({
    balance: 125_250,
    round: { id: seen.roundId, totalWin: 350, complete: true, acknowledged: false },
  })
  expect(before.round.spins).toHaveLength(11)
  const writes = trackBalance(sessions.open(startup.sessionToken))

  const reply = await send(origin, '/ack', seen)
  expect(reply).toStrictEqual({ requestId: seen.requestId, balance: 125_250 })
  const after = await send(origin, '/init', startup)
  expect(after).toStrictEqual({ ...before, round: null })
  expect(await send(origin, '/ack', seen)).toStrictEqual(reply)
  const last = await send(origin, '/freespin', { ...seen, requestId: 'first-10' })
  expect(last).toMatchObject({
    balance: 125_250,
    round: { id: seen.roundId, complete: true, acknowledged: false },
    spin: before.round.spins[10],
  })
  expect(await send(origin, '/init', startup)).toStrictEqual(after)
  expect(writes).toEqual([])
  expect(draw).toHaveBeenCalledTimes(55)
})

// Created by AA-042.
test('a late retry returns the original balance and a stale round ID cannot dismiss the next result', async () => {
  const draw = drawFrom([...feature, ...feature])
  await using server = createGameServer(undefined, draw)
  const origin = await listenForTest(server)
  const first = await finishFeature(origin, 'first')
  const [reply, duplicate] = await Promise.all([send(origin, '/ack', first), send(origin, '/ack', first)])
  expect(duplicate).toStrictEqual(reply)
  expect(reply).toStrictEqual({ requestId: first.requestId, balance: 125_250 })

  const second = await finishFeature(origin, 'second')
  const pending = await send(origin, '/init', startup)
  expect(pending).toMatchObject({ balance: 125_500, round: { id: second.roundId, complete: true } })
  expect(await send(origin, '/ack', first)).toStrictEqual(reply)
  // Request IDs belong to the session. Reusing one on another route cannot place a new bet.
  const reused = { sessionId: first.sessionId, requestId: first.requestId, lineBet: 5 }
  expect(await send(origin, '/spin', reused)).toStrictEqual(reply)
  const wrong = await send(origin, '/ack', { ...first, requestId: 'stale' })
  expect(wrong).toStrictEqual({
    error: { code: 'NO_ROUND_IN_PROGRESS', message: expect.stringMatching(/\S/), retryable: false },
  })
  expect(await send(origin, '/init', startup)).toStrictEqual(pending)
  expect(await send(origin, '/ack', second)).toStrictEqual({ requestId: second.requestId, balance: 125_500 })
  expect(draw).toHaveBeenCalledTimes(110)
})

// Created by AA-042.
test('an open round, an empty session and an expired session cannot acknowledge a result', async () => {
  const draw = drawFrom([baseStops('base_trigger_3')])
  await using server = createGameServer(undefined, draw)
  const origin = await listenForTest(server)
  const { sessionId } = await send(origin, '/init', startup)
  const paid = await send(origin, '/spin', { sessionId, requestId: 'paid', lineBet: 5 })
  const open = await send(origin, '/init', startup)
  const seen = { sessionId, requestId: 'early', roundId: paid.round.id }
  const missing = { error: { code: 'NO_ROUND_IN_PROGRESS', retryable: false } }
  expect(await send(origin, '/ack', seen)).toMatchObject(missing)
  const other = await send(origin, '/init', { ...startup, sessionToken: 'other' })
  expect(await send(origin, '/ack', { ...seen, sessionId: other.sessionId })).toMatchObject(missing)
  const expired = await send(origin, '/ack', { ...seen, sessionId: 'expired' })
  expect(expired).toMatchObject({ error: { code: 'SESSION_EXPIRED', retryable: false } })
  expect(await send(origin, '/init', startup)).toStrictEqual(open)
  expect(draw).toHaveBeenCalledTimes(5)
})

// Created by AA-042.
test('only a valid acknowledgement from the owning session can clear a finished result', async () => {
  await using server = createGameServer(undefined, drawFrom(feature))
  const origin = await listenForTest(server)
  const seen = await finishFeature(origin, 'first')
  const pending = await send(origin, '/init', startup)
  for (const body of [
    null, { ...seen, sessionId: ' ' }, { ...seen, requestId: '' }, { ...seen, roundId: 7 },
    { ...seen, balance: 0 }, { ...seen, force: { stops: aces } },
  ]) {
    const response = await post(origin, '/ack', body)
    expect(response.status).toBe(400)
  }
  const other = await send(origin, '/init', { ...startup, sessionToken: 'other' })
  const foreign = await send(origin, '/ack', { ...seen, sessionId: other.sessionId })
  expect(foreign).toMatchObject({ error: { code: 'NO_ROUND_IN_PROGRESS' } })
  expect(await send(origin, '/init', startup)).toStrictEqual(pending)
  expect(await send(origin, '/ack', seen)).toStrictEqual({ requestId: seen.requestId, balance: 125_250 })
})

// Created by AA-042.
test('only an accepted new paid spin implicitly dismisses the finished round', async () => {
  const draw = drawFrom([...feature, baseStops('base_no_win')])
  await using server = createGameServer(undefined, draw)
  const origin = await listenForTest(server)
  const { sessionId } = await finishFeature(origin, 'first')
  const pending = await send(origin, '/init', startup)
  const refused = await send(origin, '/spin', { sessionId, requestId: 'invalid', lineBet: 6 })
  expect(refused).toMatchObject({ error: { code: 'INVALID_BET' } })
  await send(origin, '/spin', { sessionId, requestId: 'first', lineBet: 5 })
  expect(await send(origin, '/init', startup)).toStrictEqual(pending)

  const next = await send(origin, '/spin', { sessionId, requestId: 'next', lineBet: 5 })
  expect(next).toMatchObject({ balance: 125_150, spin: { win: 0 } })
  expect(await send(origin, '/init', startup)).toMatchObject({ balance: 125_150, round: null })
  expect(draw).toHaveBeenCalledTimes(60)
})
