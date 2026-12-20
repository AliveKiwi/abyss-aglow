import type { SavedRound } from './round'

export type InitRequest = {
  sessionToken: string
  gameId: string
  clientVersion: string
}

export type InitReply = {
  sessionId: string
  currency: {
    code: string
    symbol: string
    minorUnits: number
    symbolBefore: boolean
  }
  balance: number
  bet: {
    lines: number
    lineBetLevels: number[]
    defaultLineBetIndex: number
  }
  math: {
    id: string
    version: string
    rtp: string
  }
  settings: {
    minSpinTimeMs: number
    autoplayAllowed: boolean
    quickSpinAllowed: boolean
    slamStopAllowed: boolean
    celebrateWinsBelowBet: boolean
  }
  round: SavedRound | null
}
