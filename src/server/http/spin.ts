import type { SpinReply, SpinRequest } from '../../protocol/spin'
import { playPaidSpin } from '../rounds/paid'
import type { IntegerDraw } from '../rounds/stops'
import type { SessionStore } from '../session/open'
import { hasText } from './has-text'

function isSpinRequest(body: unknown): body is SpinRequest {
  if (typeof body !== 'object' || body === null) return false
  // Accept only the three request fields. The server supplies the outcome.
  return Object.keys(body).length === 3
    && 'sessionId' in body && hasText(body.sessionId)
    && 'requestId' in body && hasText(body.requestId)
    && 'lineBet' in body && typeof body.lineBet === 'number'
}

export function spin(body: unknown, sessions: SessionStore, draw?: IntegerDraw): SpinReply | null {
  if (!isSpinRequest(body)) return null

  const session = sessions.findById(body.sessionId)
  if (!session) {
    return { error: { code: 'SESSION_EXPIRED', message: 'Session expired.', retryable: false } }
  }

  try {
    const result = playPaidSpin(session, body.lineBet, draw)
    return 'error' in result ? result : { requestId: body.requestId, ...result }
  } catch {
    return { error: { code: 'SERVER_ERROR', message: 'Could not play the spin.', retryable: true } }
  }
}
