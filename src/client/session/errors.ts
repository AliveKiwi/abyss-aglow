import type { InitReply } from '../../protocol/init'
import type { Round } from '../../protocol/round'
import type { SpinFailure } from '../../protocol/spin'

/** Created by AA-103. */
export function sessionAction(code: SpinFailure['error']['code']) {
  switch (code) {
    case 'ROUND_IN_PROGRESS':
    case 'NO_ROUND_IN_PROGRESS': return 'refresh'
    case 'SESSION_EXPIRED': return 'expired'
  }
}

/** Created by AA-103. */
export function canRestore(sessionId: string, { sessionId: id, balance, round }: InitReply, rejected: Round | null) {
  if (id !== sessionId || !Number.isSafeInteger(balance) || balance < 0) return false
  if (round === null) return true
  if (!round?.id || !round.freeSpins || !round.spins?.length
    || !Number.isSafeInteger(round.totalWin) || round.totalWin < 0) return false

  // Restoring the same pending step would schedule the rejected free spin or acknowledgement again.
  if (round.id !== rejected?.id) return true
  return !rejected.complete && (round.complete || round.freeSpins.played > rejected.freeSpins!.played)
}
