import type { FreeSpin, PaidSpin, Round } from './round'

export type HistoryRequest = { sessionId: string, roundId?: string }
export type RoundSummary = Pick<Round, 'id' | 'totalBet' | 'totalWin'>
export type ReplayStep = { round: Round, spin: PaidSpin | FreeSpin }
export type HistoryResult = { rounds: RoundSummary[] } | { steps: ReplayStep[] }
