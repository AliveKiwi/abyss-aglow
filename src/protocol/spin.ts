import type { PaidSpin, Round } from './round'

export type SpinRequest = {
  sessionId: string
  requestId: string
  lineBet: number
}

type SpinError = {
  code: 'SESSION_EXPIRED' | 'INVALID_BET' | 'INSUFFICIENT_FUNDS' | 'ROUND_IN_PROGRESS'
  message: string
  retryable: false
} | {
  code: 'SERVER_ERROR'
  message: string
  retryable: true
}

export type SpinReply = {
  requestId: string
  balance: number
  round: Round
  spin: PaidSpin
} | { error: SpinError }
