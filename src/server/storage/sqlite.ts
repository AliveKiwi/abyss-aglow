import { randomUUID } from 'node:crypto'
import { newSession, type Session, type SessionStore } from '../session/open'
import type { SqliteDatabase } from './database'
import { readHistory } from './round-log'
import { createRequestStorage } from './transaction'

/** Created by AA-043. Modified by AA-044, AA-045, AA-099, AA-130, AA-133. */
export function createSqliteSessionStore(db: SqliteDatabase, createId: () => string = randomUUID) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      sessionId TEXT PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      balance INTEGER NOT NULL,
      round TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS replies (
      sessionId TEXT NOT NULL REFERENCES sessions(sessionId),
      requestId TEXT NOT NULL,
      reply TEXT NOT NULL,
      PRIMARY KEY (sessionId, requestId)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS round_log (
      sessionId TEXT NOT NULL REFERENCES sessions(sessionId),
      roundId TEXT NOT NULL,
      spinIndex INTEGER NOT NULL,
      requestId TEXT NOT NULL,
      recordedAtMs INTEGER NOT NULL,
      balanceBefore INTEGER NOT NULL,
      balanceAfter INTEGER NOT NULL,
      round TEXT NOT NULL,
      spin TEXT NOT NULL,
      PRIMARY KEY (sessionId, roundId, spinIndex),
      UNIQUE (sessionId, requestId)
    ) STRICT
  `)
  const byToken = db.prepare('SELECT sessionId FROM sessions WHERE token = ?')
  const byId = db.prepare('SELECT balance, round FROM sessions WHERE sessionId = ?')
  const insert = db.prepare('INSERT INTO sessions (token, sessionId, balance) VALUES (?, ?, ?) RETURNING sessionId')

  // One live session keeps requests in the same queue. Replies stay in SQLite.
  const active = new Map<string, Session>()

  /** Created by AA-043. */
  function findById(sessionId: string) {
    const current = active.get(sessionId)
    if (current) return current
    const row = byId.get(sessionId)
    if (!row) return undefined

    const session = newSession(sessionId)
    session.balance = Number(row.balance)
    session.round = row.round === null ? null : JSON.parse(String(row.round))
    active.set(sessionId, session)
    return session
  }

  /** Created by AA-130. */
  function findByToken(token: string) {
    const row = byToken.get(token)
    return row && findById(String(row.sessionId))
  }

  return {
    /** Created by AA-043. Modified by AA-130, AA-133. */
    open(token) {
      const existing = findByToken(token)
      if (existing) return existing

      const session = newSession(createId())
      if (!insert.get(token, session.sessionId, session.balance)) throw new Error('Missing guest save')
      active.set(session.sessionId, session)
      return session
    },
    findByToken,
    findById,
    requests: createRequestStorage(db),
    /** Created by AA-099. */
    history(sessionId, roundId) {
      return readHistory(db, sessionId, roundId)
    },
  } satisfies SessionStore
}
