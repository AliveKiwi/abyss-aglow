import type { FreeSpin, Round } from '../../protocol/round'
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMoneyFormatter } from '../session/money'

/** Created by AA-084. */
function freeSpinEquation(spin: FreeSpin, round: Round, format: ReturnType<typeof createMoneyFormatter>) {
  // The unmultiplied awards are in line bets. The server already supplied the credit in minor units.
  let credits = spin.scatter?.pay ?? 0
  for (const line of spin.lineWins) credits += line.pay
  return strings.messages.freeSpinWin
    .replace('{base}', format(credits * round.lineBet))
    .replace('{multiplier}', String(spin.multiplier))
    .replace('{amount}', format(spin.win))
}

/** Created by AA-084. Modified by AA-087. */
export function freeSpinPayout(spin: FreeSpin, round: Round, format: ReturnType<typeof createMoneyFormatter>) {
  // At the cap the full line breakdown can exceed the amount actually credited.
  return {
    message: round.capped || spin.capReached ? strings.messages.maxWin : freeSpinEquation(spin, round, format),
    start: round.totalWin - spin.win,
    target: round.totalWin,
  }
}
