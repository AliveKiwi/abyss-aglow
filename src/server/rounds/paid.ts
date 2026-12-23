import { randomUUID } from 'node:crypto'
import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin, Round, SavedRound } from '../../protocol/round'
import { startFreeSpins } from '../../rules/free-spins'
import { resolvePaidSpin } from '../../rules/paid-spin'
import { placeBet, rejectBet } from './place-bet'
import { settleRound } from './settle'
import type { IntegerDraw } from './stops'

/** Created by AA-025. Modified by AA-026, AA-031, AA-036, AA-041, AA-102. */
export function playPaidSpin(
  session: { balance: number, round?: SavedRound | null },
  lineBet: number,
  draw?: IntegerDraw,
) {
  if (session.round?.complete === false) return rejectBet('ROUND_IN_PROGRESS')

  // Keep the stake local until the rules have scored the stops.
  const bet = placeBet({ balance: session.balance }, lineBet, draw)
  if ('error' in bet) return { ...bet, balance: session.balance }

  const paid = resolvePaidSpin(bet.stops, gameData.reelSets.base)
  const { totalWin: winCredits, freeSpins } = startFreeSpins(paid, lineBet)
  const { lineWins, scatter, wildsInView, ...details } = paid
  /** Created by AA-025. */
  const toMinorUnits = (credits: number) => credits * lineBet
  const winMinorUnits = toMinorUnits(winCredits)
  const spin: PaidSpin = {
    ...details,
    // Callback created by AA-025.
    lineWins: lineWins.map(line => ({ ...line, amount: toMinorUnits(line.pay) })),
    scatter: scatter && { ...scatter, amount: toMinorUnits(scatter.pay) },
    win: winMinorUnits,
  }

  const complete = freeSpins === null
  const round: Round = {
    id: randomUUID(),
    lineBet,
    freeSpins,
    totalBet: bet.totalBet,
    complete,
    acknowledged: complete,
    totalWin: winMinorUnits,
    capped: false,
  }

  session.round = complete ? null : structuredClone({ ...round, spins: [spin] })
  settleRound(session, round, bet.balance)
  return { balance: session.balance, round, spin }
}
