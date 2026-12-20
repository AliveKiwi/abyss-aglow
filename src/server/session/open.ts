import { randomUUID } from 'node:crypto'
import type { SavedRound } from '../../protocol/round'

type Session = {
  readonly sessionId: string
  balance: number
  round: SavedRound | null
}

export type SessionStore = ReturnType<typeof createSessionStore>

export function createSessionStore(createId: () => string = randomUUID) {
  const sessions = new Map<string, Session>()

  return {
    open(sessionToken: string): Session {
      const existing = sessions.get(sessionToken)
      if (existing) return existing

      const session = { sessionId: createId(), balance: 125_000, round: null }
      sessions.set(sessionToken, session)
      return session
    },
  }
}
