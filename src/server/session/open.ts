import { randomUUID } from 'node:crypto'
import type { SavedRound } from '../../protocol/round'
import type { RoundReply } from '../../protocol/spin'

export type Session = {
  readonly sessionId: string
  balance: number
  round: SavedRound | null
  readonly replies: Map<string, RoundReply>
}

export type SessionStore = ReturnType<typeof createSessionStore>

/** Created by AA-008. Modified by AA-027, AA-028. */
export function createSessionStore(createId: () => string = randomUUID) {
  const byToken = new Map<string, Session>()
  const byId = new Map<string, Session>()

  return {
    /** Created by AA-008. Modified by AA-027, AA-028. */
    open(sessionToken: string): Session {
      const existing = byToken.get(sessionToken)
      if (existing) return existing

      const session: Session = {
        sessionId: createId(),
        balance: 125_000,
        round: null,
        replies: new Map(),
      }
      byToken.set(sessionToken, session)
      byId.set(session.sessionId, session)
      return session
    },
    /** Created by AA-027. */
    findById(sessionId: string) {
      return byId.get(sessionId)
    },
  }
}
