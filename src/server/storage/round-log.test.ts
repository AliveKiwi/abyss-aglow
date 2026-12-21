import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { assert, expect, test, vi } from 'vitest'
import { scriptedDraw } from '../../../tests/fixtures/paid-spin'
import vectors from '../../../tests/fixtures/test-vectors.json' with { type: 'json' }
import { ack } from '../http/ack'
import { freeSpin } from '../http/free-spin'
import { spin } from '../http/spin'
import { readRoundLog } from './round-log'
import { createSqliteSessionStore } from './sqlite'

const script = vectors.rounds[1]

/** Created by AA-045. */
function spinTime(index: number) {
  // The server clock moves back five seconds just after the retrigger.
  return Date.UTC(2026, 0, 1) + index * 1_000 - (index > 7 ? 5_000 : 0)
}

/** Created by AA-045. */
async function playRetrigger(path: string) {
  using db = new DatabaseSync(path)
  const sessions = createSqliteSessionStore(db)
  const player = sessions.open('diver')
  const { sessionId } = player
  const stops = [script.baseStops, ...script.freeSpinStops].flat()
  let cursor = 0
  // Callback created by AA-045.
  const draw = vi.fn(() => stops[cursor++])
  using clock = vi.spyOn(Date, 'now').mockReturnValue(spinTime(0))
  const paid = await spin({ sessionId, requestId: 'paid', lineBet: 5 }, sessions, draw)
  assert(paid && 'spin' in paid)
  const roundId = paid.round.id
  const replies = [paid]
  for (let index = 1; index <= 20; index++) {
    clock.mockReturnValue(spinTime(index))
    const turn = { sessionId, roundId, requestId: `free-${index}` }
    const reply = await freeSpin(turn, sessions, draw)
    assert(reply && 'spin' in reply)
    replies.push(reply)
    if (index === 7) expect(await freeSpin(turn, sessions, draw)).toStrictEqual(reply)
  }
  expect(draw).toHaveBeenCalledTimes(21 * 5)
  expect(await ack({ sessionId, roundId, requestId: 'seen' }, sessions))
    .toStrictEqual({ requestId: 'seen', balance: 138_475 })
  expect(player.round).toBeNull()
  return { sessionId, roundId, replies }
}

// Created by AA-045.
test('the log alone replays the paid spin and all 20 free spins once after dismissal', async () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-'))
  const path = join(folder.path, 'session.sqlite')
  const { sessionId, roundId, replies } = await playRetrigger(path)
  using db = new DatabaseSync(path, { readOnly: true })
  db.exec('PRAGMA reverse_unordered_selects = ON')
  const rows = readRoundLog(db, sessionId, roundId)
  expect(rows).toHaveLength(21)
  for (const [index, row] of rows.entries()) {
    const { requestId, balance, round, spin } = replies[index]
    expect(row).toStrictEqual({
      sessionId, roundId, requestId, spinIndex: index, recordedAtMs: spinTime(index),
      balanceBefore: index === 0 ? 125_000 : replies[index - 1].balance,
      balanceAfter: balance, round, spin,
    })
  }
  expect(rows[7]).toMatchObject({
    balanceBefore: 124_900, balanceAfter: 124_900,
    spin: {
      multiplier: 5, scatter: { pay: 40, multipliedPay: 200, amount: 1_000 },
      win: 1_000, freeSpinsAwarded: 10,
    },
    round: { lineBet: 5, totalBet: 100, totalWin: 2_025, freeSpins: { remaining: 13 } },
  })
  expect(rows[20]).toMatchObject({
    balanceBefore: 124_900, balanceAfter: 138_475, round: { complete: true, totalWin: 13_575 },
  })
})

// Created by AA-045.
test('a lookup stays within one session and round even when players use the same request ID', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const a = sessions.open('a')
  const b = sessions.open('b')
  const bet = { sessionId: a.sessionId, requestId: 'first', lineBet: 10 }
  const win = await spin(bet, sessions, scriptedDraw('base_wild_substitutes'))
  assert(win && 'spin' in win)
  const loss = await spin({ ...bet, sessionId: b.sessionId }, sessions, scriptedDraw('base_no_win'))
  assert(loss && 'spin' in loss)
  await spin({ ...bet, requestId: 'next' }, sessions, scriptedDraw('base_no_win'))
  const draw = vi.fn()
  const refused = await spin({ ...bet, requestId: 'invalid', lineBet: 6 }, sessions, draw)
  expect(refused).toMatchObject({ error: { code: 'INVALID_BET' } })

  const reopened = createSqliteSessionStore(db)
  expect(await spin(bet, reopened, draw)).toStrictEqual(win)
  expect(draw).not.toHaveBeenCalled()
  expect(readRoundLog(db, a.sessionId, win.round.id)).toMatchObject([{
    spinIndex: 0, requestId: 'first', balanceBefore: 125_000, balanceAfter: 124_900,
    round: { lineBet: 10, totalBet: 200 }, spin: { win: 100 },
  }])
  expect(readRoundLog(db, b.sessionId, win.round.id)).toStrictEqual([])
  expect(readRoundLog(db, b.sessionId, loss.round.id)).toMatchObject([{ balanceAfter: 124_800 }])
  expect(db.prepare('SELECT COUNT(*) AS count FROM round_log').get()?.count).toBe(3)
  expect(reopened.open('a').balance).toBe(124_700)
})

// Created by AA-045.
test.each(['round_log', 'replies'])('a skipped insert into %s rolls back the whole spin', async table => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const player = sessions.open('diver')
  const bet = { sessionId: player.sessionId, requestId: 'paid', lineBet: 5 }
  db.exec(`
    CREATE TEMP TRIGGER skip_insert BEFORE INSERT ON ${table}
    BEGIN SELECT RAISE(IGNORE); END
  `)
  const failed = await spin(bet, sessions, scriptedDraw('base_trigger_3'))
  expect(failed).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
  expect(db.isTransaction).toBe(false)
  expect(player).toMatchObject({ balance: 125_000, round: null })
  const reopened = createSqliteSessionStore(db)
  expect(reopened.open('diver')).toMatchObject({ balance: 125_000, round: null })
  expect(reopened.requests.findReply(player.sessionId, bet.requestId)).toBeUndefined()
  expect(db.prepare('SELECT * FROM round_log').all()).toStrictEqual([])

  db.exec('DROP TRIGGER skip_insert')
  const retry = await spin(bet, reopened, scriptedDraw('base_trigger_3'))
  assert(retry && 'spin' in retry)
  expect(readRoundLog(db, player.sessionId, retry.round.id)).toMatchObject([{ balanceAfter: 124_900 }])
})
