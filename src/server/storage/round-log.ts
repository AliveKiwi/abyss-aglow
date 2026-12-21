import type { DatabaseSync } from 'node:sqlite'
import type { FreeSpin, PaidSpin, Round } from '../../protocol/round'

/** Balances, bets and awarded amounts use minor units. The spin keeps its paytable credits too. */
export type LoggedSpin = {
  sessionId: string
  roundId: string
  spinIndex: number
  requestId: string
  recordedAtMs: number
  balanceBefore: number
  balanceAfter: number
  round: Round
  spin: PaidSpin | FreeSpin
}

/**
 * Read only this session's spin records, even after the round has been dismissed.
 * The paid spin is zero. Timestamps can tie or go backwards.
 * Created by AA-045.
 */
export function readRoundLog(db: DatabaseSync, sessionId: string, roundId: string): LoggedSpin[] {
  const rows = db.prepare(`
    SELECT spinIndex, requestId, recordedAtMs, balanceBefore, balanceAfter, round, spin
    FROM round_log
    WHERE sessionId = ? AND roundId = ?
    ORDER BY spinIndex
  `).all(sessionId, roundId)
  // Callback created by AA-045.
  return rows.map(row => ({
    sessionId,
    roundId,
    spinIndex: Number(row.spinIndex),
    requestId: String(row.requestId),
    recordedAtMs: Number(row.recordedAtMs),
    balanceBefore: Number(row.balanceBefore),
    balanceAfter: Number(row.balanceAfter),
    round: JSON.parse(String(row.round)),
    spin: JSON.parse(String(row.spin)),
  }))
}
