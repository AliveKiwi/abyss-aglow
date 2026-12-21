import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { newSession, type Session, type SessionStore } from '../session/open'

/** Created by AA-043. */
export function createSqliteSessionStore(db: DatabaseSync, createId: () => string = randomUUID) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      sessionId TEXT PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      balance INTEGER NOT NULL,
      round TEXT
    ) STRICT
  `)
  const byToken = db.prepare('SELECT sessionId FROM sessions WHERE token = ?')
  const byId = db.prepare('SELECT balance, round FROM sessions WHERE sessionId = ?')
  const insert = db.prepare('INSERT INTO sessions (token, sessionId, balance) VALUES (?, ?, ?)')
  const update = db.prepare('UPDATE sessions SET balance = ?, round = ? WHERE sessionId = ?')

  // All requests for one session must share its queue and in-memory replies.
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

  return {
    /** Created by AA-043. */
    open(token) {
      const row = byToken.get(token)
      if (row) return findById(String(row.sessionId))!

      const session = newSession(createId())
      insert.run(token, session.sessionId, session.balance)
      active.set(session.sessionId, session)
      return session
    },
    findById,
    /** Created by AA-043. */
    save({ balance, round, sessionId }) {
      const result = update.run(balance, round === null ? null : JSON.stringify(round), sessionId)
      if (result.changes !== 1) throw new Error('Missing session snapshot')
    },
  } satisfies SessionStore
}
