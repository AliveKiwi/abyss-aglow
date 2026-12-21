import type { RoundReply } from '../../protocol/spin'
import { requestAck } from '../rounds/requests'
import type { SessionStore } from '../session/open'
import { isRoundRequest, withSession } from './spin-request'

/** Created by AA-042. */
export async function ack(body: unknown, sessions: SessionStore): Promise<RoundReply | null> {
  if (!isRoundRequest(body)) return null

  // Callback created by AA-042.
  return withSession(sessions, body.sessionId, session =>
    requestAck(session, body.requestId, body.roundId))
}
