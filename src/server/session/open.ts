import { randomUUID } from 'node:crypto'
import type { HistoryResult } from '../../protocol/history'
import type { SavedRound } from '../../protocol/round'
import type { RoundReply } from '../../protocol/spin'

export type SessionSnapshot = {
  readonly sessionId: string
  balance: number
  round: SavedRound | null
}

export type Session = SessionSnapshot & {
  readonly replies: Map<string, RoundReply>
}

export type RequestStorage = {
  findReply(sessionId: string, requestId: string): RoundReply | undefined
  save(snapshot: SessionSnapshot, requestId: string, reply: RoundReply): void
}

export type SessionStore = {
  open(sessionToken: string): Session
  findByToken(sessionToken: string): Session | undefined
  findById(sessionId: string): Session | undefined
  requests?: RequestStorage
  history?(sessionId: string, roundId?: string): HistoryResult
}

/** Created by AA-043. */
export function newSession(sessionId: string): Session {
  return { sessionId, balance: 125_000, round: null, replies: new Map() }
}

/** Created by AA-008. Modified by AA-027, AA-028, AA-043, AA-130. */
export function createSessionStore(createId: () => string = randomUUID): SessionStore {
  const byToken = new Map<string, Session>()
  const byId = new Map<string, Session>()

  return {
    /** Created by AA-008. Modified by AA-027, AA-028, AA-043. */
    open(sessionToken: string): Session {
      const existing = byToken.get(sessionToken)
      if (existing) return existing

      const session = newSession(createId())
      byToken.set(sessionToken, session)
      byId.set(session.sessionId, session)
      return session
    },
    /** Created by AA-130. */
    findByToken(sessionToken: string) {
      return byToken.get(sessionToken)
    },
    /** Created by AA-027. */
    findById(sessionId: string) {
      return byId.get(sessionId)
    },
  }
}
