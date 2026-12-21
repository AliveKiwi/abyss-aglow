import type { Round } from '../../protocol/round'

/**
 * Apply one new result in minor units. Free spins keep the balance after the original stake.
 * The rules include the triggering win and apply any cap before marking the round complete.
 * Created by AA-041.
 */
export function settleRound(
  session: { balance: number },
  round: Round,
  balanceAfterStake = session.balance,
) {
  const balance = round.complete ? balanceAfterStake + round.totalWin : balanceAfterStake
  if (balance !== session.balance) session.balance = balance
}
