import type { RequestIds, RoundReply, RoundRequest } from '../../protocol/spin'
import type { Session, SessionStore } from '../session/open'
import { hasText } from './has-text'

export const serverError = {
  error: { code: 'SERVER_ERROR', message: 'Could not process the request.', retryable: true },
} as const

export const sessionExpired = {
  error: { code: 'SESSION_EXPIRED', message: 'Session expired.', retryable: false },
} as const

/** Created by AA-040. Modified by AA-042. */
export function hasRequestIds(body: unknown): body is RequestIds {
  if (typeof body !== 'object' || body === null) return false
  // The only other field is a line bet or a round ID.
  return Object.keys(body).length === 3
    && 'sessionId' in body && hasText(body.sessionId)
    && 'requestId' in body && hasText(body.requestId)
}

/** Created by AA-040. Modified by AA-042. */
export function isRoundRequest(body: unknown): body is RoundRequest {
  return hasRequestIds(body) && 'roundId' in body && hasText(body.roundId)
}

/** Created by AA-040. Modified by AA-042, AA-043, AA-131. */
export async function withSession(
  sessions: SessionStore,
  sessionId: string,
  perform: (session: Session) => Promise<RoundReply>,
): Promise<RoundReply> {
  try {
    const session = sessions.findById(sessionId)
    if (!session) return sessionExpired
    return await perform(session)
  } catch {
    return serverError
  }
}
