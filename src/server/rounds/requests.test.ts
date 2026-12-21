import { assert, expect, test, vi } from 'vitest'
import { anglerWin, scriptedDraw } from '../../../tests/fixtures/paid-spin'
import { createGameServer } from '../http/server'
import { spin } from '../http/spin'
import { listenForTest } from '../http/test-listener'
import { createSessionStore } from '../session/open'
import { requestPaidSpin } from './requests'

/** Created by AA-028. */
function trackBalance(session: { balance: number }) {
  const writes: number[] = []
  let balance = session.balance
  Object.defineProperty(session, 'balance', {
    /** Created by AA-028. */
    get: () => balance,
    /** Created by AA-028. */
    set(value: number) {
      writes.push(value)
      balance = value
    },
  })
  return writes
}

// Created by AA-028.
test.each(['in sequence', 'together'])('two copies sent %s play only one paid spin', async timing => {
  const sessions = createSessionStore()
  const player = sessions.open('player-a')
  const writes = trackBalance(player)
  // A second spin would land on a loss and cost another 100 cents.
  const stops = [...anglerWin.spin.stops, 33, 41, 22, 4, 16]
  let reel = 0
  // Callback created by AA-028.
  const draw = vi.fn(() => stops[reel++])
  await using server = createGameServer(sessions, draw)
  const origin = await listenForTest(server)
  const bet = { sessionId: player.sessionId, requestId: 'press-1', lineBet: 5 }

  /** Created by AA-028. */
  async function send() {
    const response = await fetch(origin + '/spin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bet),
    })
    expect(response.status).toBe(200)
    return response.json()
  }

  const [first, retry] = timing === 'together'
    ? await Promise.all([send(), send()])
    : [await send(), await send()]

  expect.soft(writes).toEqual([124_950])
  expect.soft(draw).toHaveBeenCalledTimes(5)
  expect(first).toStrictEqual({ requestId: 'press-1', ...anglerWin })
  expect(retry).toStrictEqual(first)
  expect(player.replies).toStrictEqual(new Map([['press-1', first]]))
  expect(sessions.open('player-a').balance).toBe(124_950)
})

// Created by AA-028.
test('a different session can use the same request ID for its own spin', async () => {
  const sessions = createSessionStore()
  const a = sessions.open('player-a')
  const b = sessions.open('player-b')
  const bet = { requestId: 'press-1', lineBet: 5 }
  const win = scriptedDraw('base_wild_substitutes')
  const loss = scriptedDraw('base_no_win')

  const [first, second] = await Promise.all([
    spin({ ...bet, sessionId: a.sessionId }, sessions, win),
    spin({ ...bet, sessionId: b.sessionId }, sessions, loss),
  ])

  expect(first).toStrictEqual({ requestId: 'press-1', ...anglerWin })
  expect(second).toMatchObject({ requestId: 'press-1', balance: 124_900, spin: { win: 0 } })
  expect([a.balance, b.balance]).toEqual([124_950, 124_900])
  expect(win).toHaveBeenCalledTimes(5)
  expect(loss).toHaveBeenCalledTimes(5)
})

// Created by AA-028.
test('editing either returned window cannot change the saved result', async () => {
  const player = createSessionStore().open('player-a')
  const draw = scriptedDraw('base_wild_substitutes')
  /** Created by AA-028. */
  const send = () => requestPaidSpin(player, 'press-1', 5, draw)
  const first = await send()
  assert(!('error' in first))
  const original = structuredClone(first)

  first.spin.window[1][1] = 'K'
  const retry = await send()
  assert(!('error' in retry))
  expect(retry.spin.window[1][1]).toBe('WD')

  retry.spin.window[1][1] = 'Q'
  expect(await send()).toStrictEqual(original)
  expect(draw).toHaveBeenCalledTimes(5)
})

// Created by AA-028.
test('a new press during the first draw waits, and a late retry leaves the newer balance alone', async () => {
  const sessions = createSessionStore()
  const player = sessions.open('player-a')
  const writes = trackBalance(player)
  const win = scriptedDraw('base_wild_substitutes')
  const loss = scriptedDraw('base_no_win')
  let second: ReturnType<typeof requestPaidSpin> | undefined
  /** Created by AA-028. */
  const draw = () => {
    second ??= requestPaidSpin(player, 'press-2', 5, loss)
    return win()
  }

  const first = await requestPaidSpin(player, 'press-1', 5, draw)
  expect(first).toStrictEqual({ requestId: 'press-1', ...anglerWin })
  expect(await second).toMatchObject({ requestId: 'press-2', balance: 124_850 })

  const retry = await requestPaidSpin(sessions.open('player-a'), 'press-1', 5, draw)
  expect(retry).toStrictEqual(first)
  expect(player.balance).toBe(124_850)
  expect(writes).toEqual([124_950, 124_850])
  expect(win).toHaveBeenCalledTimes(5)
  expect(loss).toHaveBeenCalledTimes(5)
})

// Created by AA-028.
test('a trigger on the last dollar can be replayed while a new spin is blocked', async () => {
  const player = createSessionStore().open('player-a')
  player.balance = 100
  const draw = scriptedDraw('base_trigger_3')
  const [first, retry, another] = await Promise.all([
    requestPaidSpin(player, 'press-1', 5, draw),
    requestPaidSpin(player, 'press-1', 5, draw),
    requestPaidSpin(player, 'press-2', 5, draw),
  ])

  expect(first).toMatchObject({ balance: 0, round: { totalWin: 200, freeSpins: { remaining: 10 } } })
  expect(retry).toStrictEqual(first)
  expect(another).toMatchObject({ error: { code: 'ROUND_IN_PROGRESS' } })
  expect(player.round?.spins).toHaveLength(1)
  expect(draw).toHaveBeenCalledTimes(5)
})

// Created by AA-028.
test('a failed draw leaves the request ID available for a retry', async () => {
  const sessions = createSessionStore()
  const player = sessions.open('player-a')
  const writes = trackBalance(player)
  const bet = { sessionId: player.sessionId, requestId: 'press-1', lineBet: 5 }
  // Callback created by AA-028.
  const failed = await spin(bet, sessions, () => { throw new Error('Draw failed') })
  expect(failed).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
  expect(writes).toEqual([])
  expect(player.replies.size).toBe(0)

  const retry = await spin(bet, sessions, scriptedDraw('base_wild_substitutes'))
  expect(retry).toStrictEqual({ requestId: 'press-1', ...anglerWin })
  expect(writes).toEqual([124_950])
})

// Created by AA-028.
test('a final refusal stays refused even when the same ID is sent with a cheaper bet', async () => {
  const player = createSessionStore().open('player-a')
  player.balance = 99
  const draw = scriptedDraw('base_no_win')

  const first = await requestPaidSpin(player, 'press-1', 5, draw)
  expect(first).toMatchObject({ error: { code: 'INSUFFICIENT_FUNDS', retryable: false } })
  expect(await requestPaidSpin(player, 'press-1', 1, draw)).toStrictEqual(first)
  expect(player.balance).toBe(99)
  expect(draw).not.toHaveBeenCalled()
})
