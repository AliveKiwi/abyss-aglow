import type { FreeSpin, PaidSpin, Round } from './round'

export type SpinIds = {
  sessionId: string
  requestId: string
}

export type SpinRequest = SpinIds & { lineBet: number }
export type FreeSpinRequest = SpinIds & { roundId: string }

type SpinError = {
  code: 'SESSION_EXPIRED' | 'INVALID_BET' | 'INSUFFICIENT_FUNDS' | 'ROUND_IN_PROGRESS' | 'NO_ROUND_IN_PROGRESS'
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
  spin: PaidSpin | FreeSpin
} | { error: SpinError }
