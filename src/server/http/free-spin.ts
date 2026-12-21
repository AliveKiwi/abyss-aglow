import type { FreeSpinRequest, SpinReply } from '../../protocol/spin'
import { requestFreeSpin } from '../rounds/requests'
import type { IntegerDraw } from '../rounds/stops'
import type { SessionStore } from '../session/open'
import { hasText } from './has-text'
import { hasSpinIds, withSpinSession } from './spin-request'

/** Created by AA-040. */
function isFreeSpinRequest(body: unknown): body is FreeSpinRequest {
  return hasSpinIds(body) && 'roundId' in body && hasText(body.roundId)
}

/** Created by AA-040. */
export async function freeSpin(
  body: unknown,
  sessions: SessionStore,
  draw?: IntegerDraw,
): Promise<SpinReply | null> {
  if (!isFreeSpinRequest(body)) return null

  // Callback created by AA-040.
  return withSpinSession(sessions, body.sessionId, session =>
    requestFreeSpin(session, body.requestId, body.roundId, draw))
}
