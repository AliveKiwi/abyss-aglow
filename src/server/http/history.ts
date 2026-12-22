import type { HistoryRequest, ReplayStep, RoundSummary, HistoryResult } from '../../protocol/history'
import type { Session, SessionStore } from '../session/open'
import { hasText } from './has-text'

/** Created by AA-099. */
function valid(body: unknown): body is HistoryRequest {
  if (!body || typeof body !== 'object' || !('sessionId' in body) || !hasText(body.sessionId)) return false
  return 'roundId' in body ? Object.keys(body).length === 2 && hasText(body.roundId) : Object.keys(body).length === 1
}

/** Created by AA-099. */
export function history(body: unknown, sessions: SessionStore) {
  if (!valid(body)) return null
  const { sessionId, roundId } = body
  const session = sessions.findById(sessionId)
  if (!session) return { error: { code: 'SESSION_EXPIRED', message: 'Session expired.', retryable: false } }
  if (sessions.history) return sessions.history(sessionId, roundId)
  return memoryHistory(session, roundId)
}

/** Created by AA-099. */
function memoryHistory(session: Session, roundId?: string): HistoryResult {
  const rounds: RoundSummary[] = []
  const steps: ReplayStep[] = []
  for (const reply of session.replies.values()) {
    if (!('spin' in reply)) continue
    const { round, spin } = reply
    if (roundId === round.id) steps.push({ round, spin })
    if (!roundId && round.complete) {
      const { id, totalBet, totalWin } = round
      rounds.push({ id, totalBet, totalWin })
    }
  }
  if (!roundId) return { rounds: rounds.reverse() }
  return { steps: steps.at(-1)?.round.complete ? structuredClone(steps) : [] }
}
