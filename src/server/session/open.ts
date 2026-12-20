import { randomUUID } from 'node:crypto'

type Session = {
  readonly sessionId: string
  balance: number
  round: null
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
