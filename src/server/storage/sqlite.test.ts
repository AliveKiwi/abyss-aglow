import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { assert, expect, test } from 'vitest'
import { scriptedDraw } from '../../../tests/fixtures/paid-spin'
import qa from '../../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { ack } from '../http/ack'
import { freeSpin } from '../http/free-spin'
import { init } from '../http/init'
import { spin } from '../http/spin'
import { createSqliteSessionStore } from './sqlite'

const startup = { sessionToken: 'diver', gameId: 'abyss-aglow', clientVersion: '1.0.0' }

// Created by AA-043.
test('each token and session ID restores only its own saved balance', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const first = sessions.open('a')
  const second = sessions.open('b')
  const bet = { sessionId: first.sessionId, requestId: 'paid', lineBet: 10 }
  await spin(bet, sessions, scriptedDraw('base_no_win'))

  const reopened = createSqliteSessionStore(db)
  expect(reopened.findById(first.sessionId)?.balance).toBe(124_800)
  expect(reopened.open('a')).toBe(reopened.findById(first.sessionId))
  expect(reopened.open('b')).toMatchObject({ sessionId: second.sessionId, balance: 125_000 })
})

/** Created by AA-043. */
function freeDraw(id: string) {
  // Callback created by AA-043.
  const screen = qa.scenarios.find(example => example.id === id)
  assert(screen?.reelSet === 'freeSpins')
  let reel = 0
  // Callback created by AA-043.
  return () => screen.stops[reel++]
}

/** Created by AA-043. */
async function startFeature(path: string) {
  using db = new DatabaseSync(path)
  const sessions = createSqliteSessionStore(db)
  const { sessionId } = init(startup, sessions)!
  const bet = { sessionId, requestId: 'paid', lineBet: 10 }
  const paid = await spin(bet, sessions, scriptedDraw('base_trigger_3'))
  assert(paid && 'spin' in paid)
  const turn = { sessionId, roundId: paid.round.id, requestId: 'free-1' }
  await freeSpin(turn, sessions, freeDraw('free_two_wilds_win'))
  const before = init(startup, sessions)!
  expect(before).toMatchObject({
    balance: 124_800,
    round: {
      id: turn.roundId, lineBet: 10, totalBet: 200, totalWin: 700, complete: false,
      freeSpins: { played: 1, remaining: 9, multiplier: 3, featureWin: 300 },
      spins: [{ type: 'base', win: 400 }, { type: 'free', index: 1, win: 300 }],
    },
  })
  return before
}

// Created by AA-043.
test('reopening SQLite restores the same session, stake and pending feature', async () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-'))
  const path = join(folder.path, 'session.sqlite')
  const before = await startFeature(path)

  using db = new DatabaseSync(path)
  const sessions = createSqliteSessionStore(db)
  const after = init(startup, sessions)!
  expect(after.balance).toBe(124_800)
  expect(after).toStrictEqual(before)

  const turn = { sessionId: before.sessionId, roundId: before.round!.id, requestId: 'free-2' }
  const next = await freeSpin(turn, sessions, freeDraw('free_retrigger'))
  expect(next).toMatchObject({
    balance: 124_800,
    spin: { index: 2, multiplierBefore: 3, win: 1_200 },
    round: { lineBet: 10, totalWin: 1_900, freeSpins: { played: 2, remaining: 18 } },
  })
})

// Created by AA-043.
test('the original session ID works before /init, and settlement and dismissal survive restarts', async () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-'))
  const path = join(folder.path, 'session.sqlite')
  const before = await startFeature(path)
  const ids = { sessionId: before.sessionId, roundId: before.round!.id }
  {
    using db = new DatabaseSync(path)
    const sessions = createSqliteSessionStore(db)
    for (let index = 2; index <= 10; index++) {
      const turn = { ...ids, requestId: `free-${index}` }
      const reply = await freeSpin(turn, sessions, freeDraw('free_no_win_no_wild'))
      expect(reply).toMatchObject({ spin: { index, win: 0 } })
    }
  }
  {
    using db = new DatabaseSync(path)
    const sessions = createSqliteSessionStore(db)
    const pending = init(startup, sessions)!
    expect(pending).toMatchObject({
      sessionId: ids.sessionId, balance: 125_500,
      round: { id: ids.roundId, complete: true, acknowledged: false, totalWin: 700 },
    })
    expect(pending.round!.spins).toHaveLength(11)
    expect(await ack({ ...ids, requestId: 'seen' }, sessions)).toStrictEqual({
      requestId: 'seen', balance: 125_500,
    })
  }
  using db = new DatabaseSync(path)
  expect(init(startup, createSqliteSessionStore(db))).toStrictEqual({
    ...before, balance: 125_500, round: null,
  })
})

// Created by AA-043.
test('a retry reads its saved reply without writing another snapshot', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const player = sessions.open(startup.sessionToken)
  const bet = { sessionId: player.sessionId, requestId: 'paid', lineBet: 10 }
  const draw = scriptedDraw('base_no_win')
  const paid = await spin(bet, sessions, draw)
  expect(paid).toMatchObject({ balance: 124_800 })

  db.exec('PRAGMA query_only = ON')
  expect(await spin(bet, sessions, draw)).toStrictEqual(paid)
  expect(draw).toHaveBeenCalledTimes(5)
})

// Created by AA-043.
test('a failed snapshot leaves the last saved game available', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const before = init(startup, sessions)!
  const bet = { sessionId: before.sessionId, requestId: 'paid', lineBet: 10 }
  db.exec('PRAGMA query_only = ON')
  const failed = await spin(bet, sessions, scriptedDraw('base_trigger_3'))
  expect(failed).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
  expect(init(startup, sessions)).toStrictEqual(before)

  db.exec('PRAGMA query_only = OFF')
  const retry = await spin(bet, sessions, scriptedDraw('base_no_win'))
  expect(retry).toMatchObject({ balance: 124_800, spin: { win: 0 } })
  expect(init(startup, createSqliteSessionStore(db))).toStrictEqual({
    ...before, balance: 124_800,
  })
})
