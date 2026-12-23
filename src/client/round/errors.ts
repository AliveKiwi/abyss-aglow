import type { SpinFailure } from '../../protocol/spin'
import strings from '../data/strings.en.json' with { type: 'json' }

/** Created by AA-102. */
export function refusedBet(reply: SpinFailure, confirmedBalance: number) {
  const { code } = reply.error
  if (code !== 'INSUFFICIENT_FUNDS' && code !== 'INVALID_BET') return
  // Older saved refusals carry only the error. Never restore the temporary stake preview.
  const { balance = confirmedBalance } = reply
  if (!Number.isSafeInteger(balance) || balance < 0) return
  const resetBet = code === 'INVALID_BET'
  return { balance, resetBet, message: resetBet ? strings.errors.generic : strings.errors.insufficientFunds }
}
