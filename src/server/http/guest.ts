import { createHash, randomBytes } from 'node:crypto'
import type { Session, SessionStore } from '../session/open'

const prefix = '__Host-abyss-guest='

/** Keep the cookie itself out of saved sessions. Created by AA-130. */
function guestKey(token: string) {
  return 'guest:' + createHash('sha256').update(token).digest('hex')
}

/** A browser may return an issued token but cannot choose a new one. Created by AA-130. Modified by AA-132, AA-133. */
export function readGuestKey(cookies = '') {
  // Callback created by AA-130.
  const matches = cookies.split(/;\s*/).filter(pair => pair.startsWith(prefix))
  if (matches.length !== 1) return
  const token = matches[0].slice(prefix.length)
  if (!/^[a-f0-9]{64}$/.test(token)) return
  return guestKey(token)
}

/** Created by AA-130. Modified by AA-132, AA-133. */
export function findGuest(sessions: SessionStore, cookies = '') {
  const key = readGuestKey(cookies)
  if (key) return sessions.findByToken(key)
}

/** Game actions may only use an existing guest. Created by AA-131. Modified by AA-133. */
export function ownsSession(body: unknown, sessions: SessionStore, cookies = '') {
  return matchesGuest(body, findGuest(sessions, cookies))
}

/** Created by AA-131. Modified by AA-133. */
export function matchesGuest(body: unknown, guest?: Session) {
  if (!body || typeof body !== 'object' || !('sessionId' in body)) return false
  return guest !== undefined && guest.sessionId === body.sessionId
}

/** Created by AA-130. Modified by AA-132, AA-133. */
export function issueGuest() {
  const token = randomBytes(32).toString('hex')
  return {
    key: guestKey(token),
    setCookie: prefix + token + '; Path=/; Secure; HttpOnly; SameSite=Lax',
  }
}

/** Created by AA-130. Modified by AA-132, AA-133. */
export function createGuest(sessions: SessionStore) {
  const { key, setCookie } = issueGuest()
  return { session: sessions.open(key), setCookie }
}
