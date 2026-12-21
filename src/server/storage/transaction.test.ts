import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { assert, expect, test, vi } from 'vitest'
import { freeDraw } from '../../../tests/fixtures/free-spin'
import { scriptedDraw } from '../../../tests/fixtures/paid-spin'
import { ack } from '../http/ack'
import { freeSpin } from '../http/free-spin'
import { init } from '../http/init'
import { spin } from '../http/spin'
import { createSqliteSessionStore } from './sqlite'

const startup = { sessionToken: 'diver', gameId: 'abyss-aglow', clientVersion: '1.0.0' }
const bet = { requestId: 'press-1', lineBet: 10 }

// Created by AA-044.
test('an interruption after the debit leaves no charge or reply after restart', async () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-'))
  const path = join(folder.path, 'session.sqlite')
  let before
  {
    using db = new DatabaseSync(path)
    const sessions = createSqliteSessionStore(db)
    before = init(startup, sessions)!
    // FAIL stops the statement after the change. The transaction must undo it.
    db.exec(`
      CREATE TEMP TRIGGER interrupt_debit AFTER UPDATE OF balance ON sessions
      WHEN OLD.balance = 125000 AND NEW.balance = 124800
      BEGIN SELECT RAISE(FAIL, 'interrupted after debit'); END
    `)
    const request = { ...bet, sessionId: before.sessionId }
    const failed = await spin(request, sessions, scriptedDraw('base_no_win'))
    expect(failed).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
    expect(init(startup, sessions)).toStrictEqual(before)
    expect(db.isTransaction).toBe(false)
  }

  using reopened = new DatabaseSync(path)
  const sessions = createSqliteSessionStore(reopened)
  expect(init(startup, sessions)).toStrictEqual(before)
  const draw = scriptedDraw('base_no_win')
  const retry = await spin({ ...bet, sessionId: before.sessionId }, sessions, draw)
  expect(retry).toMatchObject({ balance: 124_800, spin: { win: 0 } })
  expect(draw).toHaveBeenCalledTimes(5)
})

// Created by AA-044.
test('a successful spin retried after restart returns the original reply without a second stake', async () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-'))
  const path = join(folder.path, 'session.sqlite')
  let request, first
  {
    using db = new DatabaseSync(path)
    const sessions = createSqliteSessionStore(db)
    request = { ...bet, sessionId: sessions.open(startup.sessionToken).sessionId }
    first = await spin(request, sessions, scriptedDraw('base_no_win'))
    expect(first).toMatchObject({ balance: 124_800, spin: { win: 0 } })
  }

  using reopened = new DatabaseSync(path)
  const sessions = createSqliteSessionStore(reopened)
  reopened.exec('PRAGMA query_only = ON')
  const draw = scriptedDraw('base_no_win')
  const retry = await spin(request, sessions, draw)
  expect(init(startup, sessions)?.balance).toBe(124_800)
  expect(retry).toStrictEqual(first)
  expect(draw).not.toHaveBeenCalled()
})

// Created by AA-044.
test('a skipped reply insert cannot leave a charge or a new feature behind', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const before = init(startup, sessions)!
  const request = { ...bet, sessionId: before.sessionId }
  // IGNORE skips the insert without throwing an exception.
  db.exec(`
    CREATE TEMP TRIGGER skip_reply BEFORE INSERT ON replies
    BEGIN SELECT RAISE(IGNORE); END
  `)
  const failed = await spin(request, sessions, scriptedDraw('base_trigger_3'))
  expect(failed).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
  expect(init(startup, sessions)).toStrictEqual(before)
  expect(init(startup, createSqliteSessionStore(db))).toStrictEqual(before)
  expect(sessions.requests.findReply(before.sessionId, bet.requestId)).toBeUndefined()
})

// Created by AA-044.
test('SQLite rejects a duplicate key and rolls back the attempted replacement balance', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const { sessionId } = sessions.open(startup.sessionToken)
  const first = await spin({ ...bet, sessionId }, sessions, scriptedDraw('base_no_win'))
  assert(first && 'spin' in first)

  // Bypass the queue to check the database itself protects the first result.
  const duplicate = { sessionId, balance: 124_600, round: null }
  // Callback created by AA-044.
  expect(() => sessions.requests.save(duplicate, bet.requestId, { ...first, balance: 124_600 }))
    .toThrow(/UNIQUE constraint failed/)
  expect(db.isTransaction).toBe(false)
  const reopened = createSqliteSessionStore(db)
  expect(reopened.open(startup.sessionToken).balance).toBe(124_800)
  expect(reopened.requests.findReply(sessionId, bet.requestId)).toStrictEqual(first)
})

// Created by AA-044.
test('one request ID can belong to two players and late replies leave newer balances alone', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const a = { ...bet, sessionId: sessions.open('a').sessionId }
  const b = { ...bet, sessionId: sessions.open('b').sessionId }
  const loss = await spin(a, sessions, scriptedDraw('base_no_win'))
  const win = await spin(b, sessions, scriptedDraw('base_wild_substitutes'))
  expect(loss).toMatchObject({ balance: 124_800 })
  expect(win).toMatchObject({ balance: 124_900 })
  await spin({ ...a, requestId: 'press-2' }, sessions, scriptedDraw('base_no_win'))

  const reopened = createSqliteSessionStore(db)
  const draw = vi.fn()
  expect(await spin(b, reopened, draw)).toStrictEqual(win)
  expect(await spin(a, reopened, draw)).toStrictEqual(loss)
  expect(reopened.open('a').balance).toBe(124_600)
  expect(reopened.open('b').balance).toBe(124_900)
  expect(draw).not.toHaveBeenCalled()
})

// Created by AA-044.
test('a final refusal keeps its ID after restart even if the bet changes', async () => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const { sessionId } = sessions.open(startup.sessionToken)
  const draw = vi.fn()
  const refused = await spin({ ...bet, sessionId, lineBet: 6 }, sessions, draw)
  expect(refused).toMatchObject({ error: { code: 'INVALID_BET', retryable: false } })
  const reopened = createSqliteSessionStore(db)
  expect(await spin({ ...bet, sessionId }, reopened, draw)).toStrictEqual(refused)
  expect(reopened.open(startup.sessionToken).balance).toBe(125_000)
  expect(draw).not.toHaveBeenCalled()
})

// Created by AA-044.
test('a failed final free spin can settle once, then retries preserve the dismissed result', async () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-'))
  const path = join(folder.path, 'session.sqlite')
  let last, pending
  {
    using db = new DatabaseSync(path)
    const sessions = createSqliteSessionStore(db)
    const { sessionId } = sessions.open(startup.sessionToken)
    const paid = await spin({ ...bet, sessionId }, sessions, scriptedDraw('base_trigger_3'))
    assert(paid && 'spin' in paid)
    const ids = { sessionId, roundId: paid.round.id }
    for (let index = 1; index <= 9; index++) {
      await freeSpin({ ...ids, requestId: `free-${index}` }, sessions, freeDraw('free_no_win_no_wild'))
    }
    pending = init(startup, sessions)!
    expect(pending.round?.freeSpins?.remaining).toBe(1)

    db.exec(`
      CREATE TEMP TRIGGER interrupt_settlement AFTER INSERT ON replies
      BEGIN SELECT RAISE(FAIL, 'interrupted after reply'); END
    `)
    last = { ...ids, requestId: 'free-10' }
    const failed = await freeSpin(last, sessions, freeDraw('free_two_wilds_win'))
    expect(failed).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
    expect(init(startup, sessions)).toStrictEqual(pending)
    expect(sessions.requests.findReply(sessionId, last.requestId)).toBeUndefined()
  }

  const seen = { ...last, requestId: 'seen' }
  let final, dismissed
  {
    using db = new DatabaseSync(path)
    const sessions = createSqliteSessionStore(db)
    expect(init(startup, sessions)).toStrictEqual(pending)
    final = await freeSpin(last, sessions, freeDraw('free_two_wilds_win'))
    expect(final).toMatchObject({ balance: 125_500, round: { complete: true, totalWin: 700 } })
    dismissed = await ack(seen, sessions)
    expect(dismissed).toStrictEqual({ requestId: 'seen', balance: 125_500 })
  }

  using reopened = new DatabaseSync(path)
  const sessions = createSqliteSessionStore(reopened)
  const draw = vi.fn()
  expect(await freeSpin(last, sessions, draw)).toStrictEqual(final)
  expect(await ack(seen, sessions)).toStrictEqual(dismissed)
  expect(init(startup, sessions)).toStrictEqual({ ...pending, balance: 125_500, round: null })
  expect(draw).not.toHaveBeenCalled()
})
