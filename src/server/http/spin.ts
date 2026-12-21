import type { RoundReply, SpinRequest } from '../../protocol/spin'
import { requestPaidSpin } from '../rounds/requests'
import type { IntegerDraw } from '../rounds/stops'
import type { SessionStore } from '../session/open'
import { hasRequestIds, withSession } from './spin-request'

/** Created by AA-027. Modified by AA-040, AA-042. */
function isSpinRequest(body: unknown): body is SpinRequest {
  return hasRequestIds(body) && 'lineBet' in body && typeof body.lineBet === 'number'
}

/** Created by AA-027. Modified by AA-028, AA-040, AA-042, AA-043, AA-044. */
export async function spin(
  body: unknown,
  sessions: SessionStore,
  draw?: IntegerDraw,
): Promise<RoundReply | null> {
  if (!isSpinRequest(body)) return null

  // Callback created by AA-040. Modified by AA-043, AA-044.
  return withSession(sessions, body.sessionId, session =>
    requestPaidSpin(session, body.requestId, body.lineBet, draw, sessions.requests))
}
