import type { FreeSpin, PaidSpin, Round } from '../../protocol/round'
import type { SqliteDatabase } from './database'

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
 * Created by AA-045. Modified by AA-133.
 */
export function readRoundLog(db: SqliteDatabase, sessionId: string, roundId: string): LoggedSpin[] {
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

/** Created by AA-099. Modified by AA-133. */
export function readHistory(db: SqliteDatabase, sessionId: string, roundId?: string) {
  if (roundId) {
    const log = readRoundLog(db, sessionId, roundId)
    if (!log.at(-1)?.round.complete) return { steps: [] }
    // Callback created by AA-099.
    return { steps: log.map(({ round, spin }) => ({ round, spin })) }
  }
  const rows = db.prepare(`
    SELECT roundId, json_extract(round, '$.totalBet') AS bet, json_extract(round, '$.totalWin') AS win
    FROM round_log WHERE sessionId = ? AND json_extract(round, '$.complete') = 1
    ORDER BY rowid DESC
  `).all(sessionId)
  // Callback created by AA-099.
  const rounds = rows.map(row => ({ id: String(row.roundId), totalBet: Number(row.bet), totalWin: Number(row.win) }))
  return { rounds }
}
