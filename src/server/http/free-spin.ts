import type { RoundReply } from '../../protocol/spin'
import { requestFreeSpin } from '../rounds/requests'
import type { IntegerDraw } from '../rounds/stops'
import type { SessionStore } from '../session/open'
import { isRoundRequest, withSession } from './spin-request'

/** Created by AA-040. Modified by AA-042, AA-043, AA-044. */
export async function freeSpin(
  body: unknown,
  sessions: SessionStore,
  draw?: IntegerDraw,
): Promise<RoundReply | null> {
  if (!isRoundRequest(body)) return null

  // Callback created by AA-040. Modified by AA-043, AA-044.
  return withSession(sessions, body.sessionId, session =>
    requestFreeSpin(session, body.requestId, body.roundId, draw, sessions.requests))
}
