import type { FreeSpin, PaidSpin, Round } from './round'

export type RequestIds = {
  sessionId: string
  requestId: string
}

export type SpinRequest = RequestIds & { lineBet: number }
export type RoundRequest = RequestIds & { roundId: string }
export type FreeSpinRequest = RoundRequest
export type AckRequest = RoundRequest

type RoundError = {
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
} | { error: RoundError }

export type AckReply = { requestId: string, balance: number } | { error: RoundError }
/** A retry returns the original reply for this session and request ID. */
export type RoundReply = SpinReply | AckReply
