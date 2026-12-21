import type { SpinReply, SpinRequest } from '../../protocol/spin'
import { requestPaidSpin } from '../rounds/requests'
import type { IntegerDraw } from '../rounds/stops'
import type { SessionStore } from '../session/open'
import { hasSpinIds, withSpinSession } from './spin-request'

/** Created by AA-027. Modified by AA-040. */
function isSpinRequest(body: unknown): body is SpinRequest {
  return hasSpinIds(body) && 'lineBet' in body && typeof body.lineBet === 'number'
}

/** Created by AA-027. Modified by AA-028, AA-040. */
export async function spin(
  body: unknown,
  sessions: SessionStore,
  draw?: IntegerDraw,
): Promise<SpinReply | null> {
  if (!isSpinRequest(body)) return null

  // Callback created by AA-040.
  return withSpinSession(sessions, body.sessionId, session =>
    requestPaidSpin(session, body.requestId, body.lineBet, draw))
}
