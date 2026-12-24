import type { RequestStorage } from '../session/open'
import { atomic, type SqliteDatabase } from './database'

/** Created by AA-044. Modified by AA-045, AA-133. */
export function createRequestStorage(db: SqliteDatabase): RequestStorage {
  const lookup = db.prepare('SELECT reply FROM replies WHERE sessionId = ? AND requestId = ?')
  const update = db.prepare('UPDATE sessions SET balance = ?, round = ? WHERE sessionId = ? RETURNING sessionId')
  const insert = db.prepare('INSERT INTO replies (sessionId, requestId, reply) VALUES (?, ?, ?) RETURNING sessionId')
  const insertSpin = db.prepare(`
    INSERT INTO round_log (sessionId, roundId, spinIndex, requestId, recordedAtMs,
                           balanceBefore, balanceAfter, round, spin)
    SELECT sessionId, ?, ?, ?, ?, balance, ?, ?, ?
    FROM sessions WHERE sessionId = ? RETURNING sessionId
  `)

  return {
    /** Created by AA-044. */
    findReply(sessionId, requestId) {
      const row = lookup.get(sessionId, requestId)
      return row && JSON.parse(String(row.reply))
    },

    /** Created by AA-043. Modified by AA-044, AA-045, AA-133. */
    save({ sessionId, balance, round }, requestId, reply) {
      // Callback created by AA-133.
      atomic(db, () => {
        if ('spin' in reply) {
          // Capture the old wallet before updating it. The reply already contains amounts in cents.
          const { spin, round: result } = reply
          const logged = insertSpin.get(
            result.id, spin.type === 'base' ? 0 : spin.index, requestId, Date.now(),
            balance, JSON.stringify(result), JSON.stringify(spin), sessionId,
          )
          if (!logged) throw new Error('Missing spin record')
        }
        if (!('error' in reply)) {
          const updated = update.get(balance, round === null ? null : JSON.stringify(round), sessionId)
          if (!updated) throw new Error('Missing session snapshot')
        }
        if (!insert.get(sessionId, requestId, JSON.stringify(reply))) throw new Error('Missing request reply')
      })
    },
  }
}
