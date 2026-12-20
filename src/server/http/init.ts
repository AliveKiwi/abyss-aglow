import type { InitReply, InitRequest } from '../../protocol/init'
import { getPublicConfig } from '../session/config'
import type { SessionStore } from '../session/open'

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isInitRequest(body: unknown, gameId: string): body is InitRequest {
  if (typeof body !== 'object' || body === null) return false
  return 'gameId' in body && body.gameId === gameId
    && 'sessionToken' in body && hasText(body.sessionToken)
    && 'clientVersion' in body && hasText(body.clientVersion)
}

export function init(body: unknown, sessions: SessionStore): InitReply | null {
  const { bet, math } = getPublicConfig()
  if (!isInitRequest(body, math.id)) return null

  const { sessionId, balance, round } = sessions.open(body.sessionToken)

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
