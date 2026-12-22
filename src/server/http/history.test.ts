import { recordDive } from '../../../tests/fixtures/recorded-dive'
import { history } from './history'
import { DatabaseSync } from 'node:sqlite'
import { assert, expect, test } from 'vitest'
import { scriptedDraw } from '../../../tests/fixtures/paid-spin'
import { createSessionStore } from '../session/open'
import { createSqliteSessionStore } from '../storage/sqlite'
import { createGameServer } from './server'
import { spin } from './spin'
import { listenForTest, post } from './test-listener'

// Created by AA-099.
test.each(['sqlite', 'memory'])('%s lists only completed rounds in the requesting session', async kind => {
  using db = new DatabaseSync(':memory:')
  const sqlite = kind === 'sqlite'
  const store = sqlite ? createSqliteSessionStore(db) : createSessionStore()
  const a = store.open('diver')
  const b = store.open('visitor')
  const sessionId = a.sessionId
  const loss = await spin({ sessionId, requestId: 'first', lineBet: 5 }, store, scriptedDraw('base_no_win'))
  const win = await spin({ sessionId: b.sessionId, requestId: 'first', lineBet: 5 }, store, scriptedDraw('base_win_20x'))
  const dive = await spin({ sessionId, requestId: 'second', lineBet: 5 }, store, scriptedDraw('base_trigger_3'))
  assert(loss && 'spin' in loss && win && 'spin' in win && dive && 'spin' in dive)
  const sessions = sqlite ? createSqliteSessionStore(db) : store
  const before = structuredClone([sessions.findById(sessionId), sessions.findById(b.sessionId)])
  await using server = createGameServer(sessions)
  const origin = await listenForTest(server)
  const list = await post(origin, '/history', { sessionId })
  expect(list.status).toBe(200)
  expect(await list.json()).toEqual({ rounds: [{ id: loss.round.id, totalBet: 100, totalWin: 0 }] })
  for (const roundId of [win.round.id, dive.round.id, 'missing']) {
    const hidden = await post(origin, '/history', { sessionId, roundId })
    expect(await hidden.json()).toEqual({ steps: [] })
  }
  const selected = await post(origin, '/history', { sessionId, roundId: loss.round.id })
  expect(await selected.json()).toEqual({ steps: [{ round: loss.round, spin: loss.spin }] })
  expect([sessions.findById(sessionId), sessions.findById(b.sessionId)]).toEqual(before)
  expect((await post(origin, '/history', { sessionId, roundId: '' })).status).toBe(400)
  expect((await post(origin, '/history', { sessionId, lineBet: 5 })).status).toBe(400)
  expect(await (await post(origin, '/history', { sessionId: 'expired' })).json())
    .toMatchObject({ error: { code: 'SESSION_EXPIRED' } })
})

// Created by AA-099.
test.each(['sqlite', 'memory'])('%s keeps an ordered copy after acknowledgement', async kind => {
  using db = new DatabaseSync(':memory:')
  const store = kind === 'sqlite' ? createSqliteSessionStore(db) : createSessionStore()
  const player = store.open('a')
  const selection = await recordDive(store, player.sessionId)
  const sessions = kind === 'sqlite' ? createSqliteSessionStore(db) : store
  const log = history(selection, sessions)
  assert(log && 'steps' in log)
  expect(log.steps).toHaveLength(21)
  expect(log.steps[0].spin.type).toBe('base')
  expect(log.steps[3].spin.freeSpinsAwarded).toBe(10)
  expect(log.steps[20].round.totalWin).toBe(1500)
  log.steps[20].round.totalWin = 0
  const reread = history(selection, sessions)
  assert(reread && 'steps' in reread)
  expect(reread.steps[20].round.totalWin).toBe(1500)
  expect(sessions.findById(player.sessionId)).toMatchObject({ balance: 126400, round: null })
})
