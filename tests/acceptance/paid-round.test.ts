import { expect, test } from 'vitest'
import type { InitReply, InitRequest } from '../../src/protocol/init'
import type { SpinRequest } from '../../src/protocol/spin'
import { createGameServer } from '../../src/server/http/server'
import { listenForTest } from '../../src/server/http/test-listener'
import { scriptedDraw } from '../fixtures/paid-spin'

const startup: InitRequest = {
  sessionToken: 'paid-round',
  gameId: 'abyss-aglow',
  clientVersion: '1.0.0',
}

/** Created by AA-030. */
async function post(origin: string, path: '/init' | '/spin', body: InitRequest | SpinRequest) {
  const response = await fetch(origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('application/json')
  return response.json()
}

// Created by AA-030.
test('a fresh session spends one dollar on a clean loss and keeps the new balance', async () => {
  await using server = createGameServer(undefined, scriptedDraw('base_no_win'))
  const origin = await listenForTest(server)

  const opened: InitReply = await post(origin, '/init', startup)
  expect(opened).toMatchObject({
    sessionId: expect.stringMatching(/\S/),
    balance: 125_000,
    round: null,
  })

  const request: SpinRequest = { sessionId: opened.sessionId, requestId: 'press-1', lineBet: 5 }
  const result = await post(origin, '/spin', request)
  if (process.env.SHOW_SPIN === '1') console.log(JSON.stringify(result, null, 2))

  expect(result).toStrictEqual({
    requestId: request.requestId,
    balance: 124_900,
    round: {
      id: expect.stringMatching(/\S/),
      lineBet: 5,
      totalBet: 100,
      totalWin: 0,
      complete: true,
      acknowledged: true,
      capped: false,
      freeSpins: null,
    },
    spin: {
      type: 'base',
      stops: [33, 41, 22, 4, 16],
      window: [
        ['Q', 'H3', 'A'],
        ['J', 'H4', 'Q'],
        ['Q', 'Q', 'J'],
        ['K', 'K', 'Q'],
        ['K', 'K', 'A'],
      ],
      wildPositions: [],
      scatterPositions: [],
      multiplier: 1,
      lineWins: [],
      scatter: null,
      win: 0,
      freeSpinsAwarded: 0,
    },
  })

  const reopened = await post(origin, '/init', startup)
  expect(reopened).toMatchObject({
    sessionId: opened.sessionId,
    balance: result.balance,
    round: null,
  })
})
