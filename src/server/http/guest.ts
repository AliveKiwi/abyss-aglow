import { createHash, randomBytes } from 'node:crypto'
import type { SessionStore } from '../session/open'

const prefix = '__Host-abyss-guest='

/** Keep the cookie itself out of saved sessions. Created by AA-130. */
function guestKey(token: string) {
  return 'guest:' + createHash('sha256').update(token).digest('hex')
}

/** A browser may return an issued token but cannot choose a new one. Created by AA-130. */
function findGuest(sessions: SessionStore, cookies: string) {
  // Callback created by AA-130.
  const matches = cookies.split(/;\s*/).filter(pair => pair.startsWith(prefix))
  if (matches.length !== 1) return
  const token = matches[0].slice(prefix.length)
  if (!/^[a-f0-9]{64}$/.test(token)) return
  return sessions.findByToken(guestKey(token))
}

/** Game actions may only use an existing guest. Created by AA-131. */
export function ownsSession(body: unknown, sessions: SessionStore, cookies = '') {
  if (!body || typeof body !== 'object' || !('sessionId' in body)) return false
  const guest = findGuest(sessions, cookies)
  return guest !== undefined && guest.sessionId === body.sessionId
}

/** Created by AA-130. */
export function openGuest(sessions: SessionStore, cookies = '') {
  const session = findGuest(sessions, cookies)
  if (session) return { session }

  const token = randomBytes(32).toString('hex')
  return {
    session: sessions.open(guestKey(token)),
    setCookie: prefix + token + '; Path=/; Secure; HttpOnly; SameSite=Lax',
  }
}
