import type { SpinIds, SpinReply } from '../../protocol/spin'
import type { Session, SessionStore } from '../session/open'
import { hasText } from './has-text'

/** Created by AA-040. */
export function hasSpinIds(body: unknown): body is SpinIds {
  if (typeof body !== 'object' || body === null) return false
  // The only other field is the line bet for a paid spin or the round ID for a free spin.
  return Object.keys(body).length === 3
    && 'sessionId' in body && hasText(body.sessionId)
    && 'requestId' in body && hasText(body.requestId)
}

/** Created by AA-040. */
export async function withSpinSession(
  sessions: SessionStore,
  sessionId: string,
  play: (session: Session) => Promise<SpinReply>,
): Promise<SpinReply> {
  const session = sessions.findById(sessionId)
  if (!session) {
    return { error: { code: 'SESSION_EXPIRED', message: 'Session expired.', retryable: false } }
  }

  try {
    return await play(session)
  } catch {
    return { error: { code: 'SERVER_ERROR', message: 'Could not play the spin.', retryable: true } }
  }
}
