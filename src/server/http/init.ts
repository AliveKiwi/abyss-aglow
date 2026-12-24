import type { InitReply, InitRequest } from '../../protocol/init'
import { getPublicConfig } from '../session/config'
import type { SessionSnapshot, SessionStore } from '../session/open'
import { createGuest, findGuest } from './guest'
import { hasText } from './has-text'

/** Created by AA-009. Modified by AA-130, AA-133. */
export function isInitRequest(body: unknown, gameId: string): body is Pick<InitRequest, 'gameId' | 'clientVersion'> {
  if (typeof body !== 'object' || body === null) return false
  return 'gameId' in body && body.gameId === gameId
    && 'clientVersion' in body && hasText(body.clientVersion)
}

/** Created by AA-009. Modified by AA-026, AA-130. */
export function init(body: unknown, sessions: SessionStore): InitReply | null {
  const config = getPublicConfig()
  if (!isInitRequest(body, config.math.id)) return null
  if (!('sessionToken' in body) || !hasText(body.sessionToken)) return null
  return initReply(sessions.open(body.sessionToken), config)
}

/** Created by AA-130. Modified by AA-132. */
export function hostedInit(body: unknown, sessions: SessionStore, cookies: string | undefined, guestWait: () => number) {
  const config = getPublicConfig()
  if (!isInitRequest(body, config.math.id)) return null

  const existing = findGuest(sessions, cookies)
  if (existing) return { reply: initReply(existing, config) }
  const retryAfter = guestWait()
  if (retryAfter) return { retryAfter }
  const { session, setCookie } = createGuest(sessions)
  return { reply: initReply(session, config), setCookie }
}

/** Created by AA-009. Modified by AA-026, AA-130, AA-133. */
export function initReply(
  { sessionId, balance, round }: SessionSnapshot,
  { bet, math }: ReturnType<typeof getPublicConfig>,
): InitReply {
  return {
    sessionId,
    currency: { code: 'USD', symbol: '$', minorUnits: 2, symbolBefore: true },
    balance,
    bet,
    math,
    settings: {
      minSpinTimeMs: 0,
      autoplayAllowed: true,
      quickSpinAllowed: true,
      slamStopAllowed: true,
      celebrateWinsBelowBet: true,
    },
    round: structuredClone(round),
  }
}
