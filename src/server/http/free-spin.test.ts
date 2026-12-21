import { expect, test, vi } from 'vitest'
import { baseStops } from '../../../tests/fixtures/base-stops'
import { scriptedDraw } from '../../../tests/fixtures/paid-spin'
import qa from '../../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { playPaidSpin } from '../rounds/paid'
import { createSessionStore } from '../session/open'
import { createTestGameServer } from './forced-stops'
import { createGameServer } from './server'
import { listenForTest, post as postRequest } from './test-listener'

const startup = { sessionToken: 'diver', gameId: 'abyss-aglow', clientVersion: '1.0.0' }
// Callback created by AA-040.
const twoWilds = qa.scenarios.find(scenario => scenario.id === 'free_two_wilds_win')!.stops
// Callback created by AA-040.
const retrigger = qa.scenarios.find(scenario => scenario.id === 'free_retrigger')!.stops

/** Created by AA-040. */
async function post(origin: string, path: string, body: unknown, status = 200) {
  const response = await postRequest(origin, path, body)
  expect(response.status).toBe(status)
  if (status === 200) return response.json()
}

/** Created by AA-040. */
function openRound() {
  const sessions = createSessionStore()
  const player = sessions.open(startup.sessionToken)
  playPaidSpin(player, 5, scriptedDraw('base_trigger_3'))
  const turn = { sessionId: player.sessionId, requestId: 'free-1', roundId: player.round!.id }
  return { sessions, player, turn }
}

// Created by AA-040.
test('POST /freespin plays one turn and a wrong round ID leaves the next turn untouched', async () => {
  const stops = [...baseStops('base_trigger_3'), ...twoWilds, ...retrigger]
  let reel = 0
  // Callback created by AA-040.
  const draw = vi.fn(() => stops[reel++])
  await using server = createGameServer(undefined, draw)
  const origin = await listenForTest(server)
  const { sessionId } = await post(origin, '/init', startup)
  const paid = await post(origin, '/spin', { sessionId, requestId: 'paid', lineBet: 5 })
  expect(paid.round).toMatchObject({ totalWin: 200, freeSpins: { remaining: 10 } })
  const turn = { sessionId, requestId: 'free-1', roundId: paid.round.id }

  const first = await post(origin, '/freespin', turn)
  expect(first).toStrictEqual({
    requestId: 'free-1',
    balance: 124_900,
    round: {
      id: paid.round.id, lineBet: 5, totalBet: 100,
      complete: false, acknowledged: false, totalWin: 350, capped: false,
      freeSpins: { awarded: 10, played: 1, remaining: 9, multiplier: 3, featureWin: 150 },
    },
    spin: {
      type: 'free', index: 1, stops: [39, 37, 16, 24, 3],
      window: [
        ['A', 'TEN', 'SC'], ['WD', 'TEN', 'Q'], ['J', 'A', 'H4'],
        ['WD', 'K', 'TEN'], ['H2', 'J', 'A'],
      ],
      wildPositions: [[1, 0], [3, 0]], scatterPositions: [[0, 2]],
      multiplierBefore: 1, multiplier: 3,
      lineWins: [{
        line: 8, symbol: 'A', count: 3, positions: [[0, 0], [1, 0], [2, 1]],
        pay: 10, multipliedPay: 30, amount: 150,
      }],
      scatter: null, win: 150, freeSpinsAwarded: 0,
    },
  })

  const wrong = await post(origin, '/freespin', { ...turn, requestId: 'stale', roundId: 'other' })
  expect(wrong).toStrictEqual({
    error: { code: 'NO_ROUND_IN_PROGRESS', message: expect.stringMatching(/\S/), retryable: false },
  })
  expect(draw.mock.calls.slice(5)).toEqual([[44], [44], [44], [44], [44]])
  const resumed = await post(origin, '/init', startup)
  expect(resumed.balance).toBe(124_900)
  expect(resumed.round).toStrictEqual({ ...first.round, spins: [paid.spin, first.spin] })

  const second = await post(origin, '/freespin', { ...turn, requestId: 'free-2' })
  expect(second).toMatchObject({
    requestId: 'free-2',
    balance: 124_900,
    round: {
      id: paid.round.id, totalWin: 950,
      freeSpins: { awarded: 20, played: 2, remaining: 18, multiplier: 3, featureWin: 750 },
    },
    spin: {
      index: 2, stops: retrigger, multiplierBefore: 3, multiplier: 3,
      scatter: { count: 3, pay: 40, multipliedPay: 120, amount: 600 },
      win: 600, freeSpinsAwarded: 10,
    },
  })
  expect(await post(origin, '/freespin', turn)).toStrictEqual(first)
  expect(draw).toHaveBeenCalledTimes(15)
  const latest = await post(origin, '/init', startup)
  expect(latest.round).toStrictEqual({ ...second.round, spins: [paid.spin, first.spin, second.spin] })
})

// Created by AA-040.
test('the test server uses the saved 10-cent bet even with no balance left', async () => {
  const sessions = createSessionStore()
  const player = sessions.open(startup.sessionToken)
  player.balance = 200
  const { sessionId } = player
  const draw = vi.fn()
  await using server = createTestGameServer(sessions, draw)
  const origin = await listenForTest(server)
  const paid = await post(origin, '/spin', {
    sessionId, requestId: 'paid', lineBet: 10, force: { stops: baseStops('base_trigger_3') },
  })
  const turn = { sessionId, requestId: 'free-1', roundId: paid.round.id }
  const invalid = { ...turn, force: { stops: [44, 37, 16, 24, 3] } }
  await post(origin, '/freespin', invalid, 400)
  const request = { ...turn, force: { stops: twoWilds } }
  const [first, retry] = await Promise.all([
    post(origin, '/freespin', request),
    post(origin, '/freespin', request),
  ])

  expect(first).toMatchObject({
    balance: 0,
    round: { lineBet: 10, totalWin: 700, freeSpins: { remaining: 9, featureWin: 300 } },
    spin: { index: 1, win: 300, lineWins: [{ multipliedPay: 30, amount: 300 }] },
  })
  expect(retry).toStrictEqual(first)
  expect(player.round?.spins).toHaveLength(2)
  expect(draw).not.toHaveBeenCalled()
})

// Created by AA-040.
test('only the session with the open round can use it and the client cannot change the bet or stops', async () => {
  const { sessions, player, turn } = openRound()
  const before = structuredClone(player)
  const draw = vi.fn()
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)

  await post(origin, '/freespin', { ...turn, requestId: ' ' }, 400)
  await post(origin, '/freespin', { ...turn, roundId: ' ' }, 400)
  await post(origin, '/freespin', { ...turn, lineBet: 10 }, 400)
  await post(origin, '/freespin', { ...turn, force: { stops: twoWilds } }, 400)
  const expired = await post(origin, '/freespin', { ...turn, sessionId: 'expired' })
  expect(expired).toMatchObject({ error: { code: 'SESSION_EXPIRED', retryable: false } })
  const other = sessions.open('other')
  const missing = await post(origin, '/freespin', { ...turn, sessionId: other.sessionId })
  expect(missing).toMatchObject({ error: { code: 'NO_ROUND_IN_PROGRESS', retryable: false } })
  expect(draw).not.toHaveBeenCalled()
  expect(player).toStrictEqual(before)
})

// Created by AA-040.
test('a failed draw leaves the same request available to retry', async () => {
  const { sessions, player, turn } = openRound()
  const before = structuredClone(player)
  let reel = 0
  // Callback created by AA-040.
  const draw = vi.fn(() => twoWilds[reel++])
  // Callback created by AA-040.
  draw.mockImplementationOnce(() => { throw new Error('Draw failed') })
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)

  const failed = await post(origin, '/freespin', turn)
  expect(failed).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
  expect(player).toStrictEqual(before)
  const retry = await post(origin, '/freespin', turn)
  expect(retry).toMatchObject({ balance: 124_900, spin: { index: 1, win: 150 } })
})
