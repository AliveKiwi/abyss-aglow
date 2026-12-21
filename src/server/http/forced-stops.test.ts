import { expect, test, vi } from 'vitest'
import { baseStops } from '../../../tests/fixtures/base-stops'
import { anglerWin, scriptedDraw } from '../../../tests/fixtures/paid-spin'
import { createSessionStore } from '../session/open'
import { createTestGameServer } from './forced-stops'
import { createGameServer } from './server'
import { listenForTest } from './test-listener'

const bet = { sessionId: 's-test', requestId: 'press-1', lineBet: 5 }
const stops = baseStops('base_trigger_3')
const trigger = { ...bet, force: { stops } }

/** Created by AA-029. */
function openPlayer() {
  // Callback created by AA-029.
  const sessions = createSessionStore(() => bet.sessionId)
  return { sessions, player: sessions.open('player') }
}

/** Created by AA-029. */
function postSpin(origin: string, body: unknown) {
  return fetch(origin + '/spin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Created by AA-029. */
async function spinReply(origin: string, body: unknown) {
  const response = await postSpin(origin, body)
  expect(response.status).toBe(200)
  return response.json()
}

// Created by AA-029.
test('the regular server refuses force.stops before drawing or changing the session', async () => {
  const { sessions, player } = openPlayer()
  const before = structuredClone(player)
  // Callback created by AA-029.
  const draw = vi.fn(() => 0)
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const response = await postSpin(origin, trigger)

  expect(response.status).toBe(400)
  expect(draw).not.toHaveBeenCalled()
  expect(player).toStrictEqual(before)
})

// Created by AA-029.
test('the test server plays base_trigger_3 and a retry returns the same round', async () => {
  const { sessions, player } = openPlayer()
  // Callback created by AA-029.
  const draw = vi.fn(() => 0)
  await using server = createTestGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const first = await spinReply(origin, trigger)
  expect(first).toMatchObject({
    requestId: bet.requestId,
    balance: 124_900,
    round: { totalBet: 100, totalWin: 200, complete: false, freeSpins: { remaining: 10 } },
    spin: {
      stops: [46, 3, 13, 47, 35],
      scatterPositions: [[0, 0], [2, 0], [4, 0]],
      scatter: { count: 3, amount: 200 },
      freeSpinsAwarded: 10,
    },
  })

  expect(await spinReply(origin, trigger)).toStrictEqual(first)
  expect(player.balance).toBe(124_900)
  expect(player.round?.spins).toStrictEqual([first.spin])
  expect(player.replies.size).toBe(1)
  expect(draw).not.toHaveBeenCalled()
})

// Created by AA-029.
test('both servers validate the request before returning a saved reply', async () => {
  const { sessions, player } = openPlayer()
  await using testServer = createTestGameServer(sessions)
  await using regularServer = createGameServer(sessions)
  const testOrigin = await listenForTest(testServer)
  const regularOrigin = await listenForTest(regularServer)
  await spinReply(testOrigin, trigger)
  expect(player.round?.freeSpins?.remaining).toBe(10)
  const before = structuredClone(player)

  const malformed = await postSpin(testOrigin, { ...bet, force: { stops: [] } })
  const forbidden = await postSpin(regularOrigin, trigger)

  expect(malformed.status).toBe(400)
  expect(forbidden.status).toBe(400)
  expect(player).toStrictEqual(before)
})

// Created by AA-029.
test.each([
  ['null force', null],
  ['a missing list', {}],
  ['a string instead of a list', { stops: '46,3,13,47,35' }],
  ['four stops', { stops: stops.slice(0, 4) }],
  ['six stops', { stops: [...stops, 0] }],
  ['a negative stop', { stops: [-1, 3, 13, 47, 35] }],
  ['a fractional stop', { stops: [46, 3.5, 13, 47, 35] }],
  ['a text stop', { stops: [46, 3, '13', 47, 35] }],
  ['a null stop', { stops: [46, 3, 13, null, 35] }],
  ['an out-of-range stop on reel five', { stops: [46, 3, 13, 47, 50] }],
  ['a supplied payout', { stops, win: 100_000 }],
])('the test server rejects %s without touching the session', async (_, force) => {
  const { sessions, player } = openPlayer()
  const before = structuredClone(player)
  // Callback created by AA-029.
  const draw = vi.fn(() => 0)
  await using server = createTestGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const response = await postSpin(origin, { ...bet, force })

  expect.soft(response.status).toBe(400)
  expect(draw).not.toHaveBeenCalled()
  expect(player).toStrictEqual(before)
})

// Created by AA-029.
test('two fresh Angler spins repeat the screen and leave the ordinary draw for the next press', async () => {
  const { sessions, player } = openPlayer()
  const draw = scriptedDraw('base_no_win')
  await using server = createTestGameServer(sessions, draw)
  const origin = await listenForTest(server)
  const request = { ...bet, force: { stops: baseStops('base_wild_substitutes') } }

  const first = await spinReply(origin, request)
  const second = await spinReply(origin, { ...request, requestId: 'press-2' })
  expect(first).toStrictEqual({ requestId: bet.requestId, ...anglerWin })
  expect(second.spin).toStrictEqual(first.spin)
  expect(second.round.id).not.toBe(first.round.id)
  expect(second.balance).toBe(124_900)
  expect(draw).not.toHaveBeenCalled()

  const ordinary = await spinReply(origin, { ...bet, requestId: 'press-3' })
  expect(ordinary).toMatchObject({
    balance: 124_800, spin: { stops: [33, 41, 22, 4, 16], win: 0 },
  })
  expect(player.balance).toBe(124_800)
  expect(draw).toHaveBeenCalledTimes(5)
})

// Created by AA-029.
test('a scripted loss still needs enough funds and a valid bet', async () => {
  const { sessions, player } = openPlayer()
  player.balance = 99
  await using server = createTestGameServer(sessions)
  const origin = await listenForTest(server)
  const request = { ...bet, force: { stops: baseStops('base_no_win') } }

  const invalid = await spinReply(origin, { ...request, requestId: 'invalid', lineBet: 6 })
  expect(invalid).toMatchObject({ error: { code: 'INVALID_BET' } })
  const refused = await spinReply(origin, request)
  expect(refused).toMatchObject({ error: { code: 'INSUFFICIENT_FUNDS' } })
  expect(player.balance).toBe(99)

  const cheaper = await spinReply(origin, { ...request, requestId: 'press-2', lineBet: 1 })
  expect(cheaper).toMatchObject({
    balance: 79, round: { totalBet: 20 }, spin: { stops: [33, 41, 22, 4, 16], win: 0 },
  })
})

// Created by AA-029.
test('the first and last positions of the base strips are valid stops', async () => {
  const { sessions } = openPlayer()
  await using server = createTestGameServer(sessions)
  const origin = await listenForTest(server)
  const edges = [0, 49, 0, 49, 0]

  const reply = await spinReply(origin, { ...bet, force: { stops: edges } })
  expect(reply).toMatchObject({ spin: { stops: edges } })
})
