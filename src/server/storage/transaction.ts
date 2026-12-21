import type { DatabaseSync } from 'node:sqlite'
import type { RequestStorage } from '../session/open'

/** Created by AA-044. Modified by AA-045. */
export function createRequestStorage(db: DatabaseSync): RequestStorage {
  const lookup = db.prepare('SELECT reply FROM replies WHERE sessionId = ? AND requestId = ?')
  const update = db.prepare('UPDATE sessions SET balance = ?, round = ? WHERE sessionId = ?')
  const insert = db.prepare('INSERT INTO replies (sessionId, requestId, reply) VALUES (?, ?, ?)')
  const insertSpin = db.prepare(`
    INSERT INTO round_log (sessionId, roundId, spinIndex, requestId, recordedAtMs,
                           balanceBefore, balanceAfter, round, spin)
    SELECT sessionId, $roundId, $spinIndex, $requestId, $recordedAtMs,
           balance, $balanceAfter, $round, $spin
    FROM sessions WHERE sessionId = $sessionId
  `)

  return {
    /** Created by AA-044. */
    findReply(sessionId, requestId) {
      const row = lookup.get(sessionId, requestId)
      return row && JSON.parse(String(row.reply))
    },

    /** Created by AA-043. Modified by AA-044, AA-045. */
    save({ sessionId, balance, round }, requestId, reply) {
      db.exec('BEGIN IMMEDIATE')
      try {
        if ('spin' in reply) {
          // Capture the old wallet before updating it. The reply already contains amounts in cents.
          const { spin, round: result } = reply
          const logged = insertSpin.run({
            sessionId, roundId: result.id, requestId, recordedAtMs: Date.now(),
            spinIndex: spin.type === 'base' ? 0 : spin.index,
            balanceAfter: balance, round: JSON.stringify(result), spin: JSON.stringify(spin),
          })
          if (logged.changes !== 1) throw new Error('Missing spin record')
        }
        if (!('error' in reply)) {
          const updated = update.run(balance, round === null ? null : JSON.stringify(round), sessionId)
          if (updated.changes !== 1) throw new Error('Missing session snapshot')
        }
        const saved = insert.run(sessionId, requestId, JSON.stringify(reply))
        if (saved.changes !== 1) throw new Error('Missing request reply')
        db.exec('COMMIT')
      } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK')
        throw error
      }
    },
  }
}
