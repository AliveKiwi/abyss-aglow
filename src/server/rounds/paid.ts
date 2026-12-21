import { randomUUID } from 'node:crypto'
import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin, Round, SavedRound } from '../../protocol/round'
import { resolvePaidSpin } from '../../rules/paid-spin'
import { placeBet, rejectBet } from './place-bet'
import type { IntegerDraw } from './stops'

/** Created by AA-026. */
function startFreeSpins(awarded: number): Round['freeSpins'] {
  if (awarded === 0) return null

  return {
    awarded,
    played: 0,
    remaining: awarded,
    multiplier: gameData.freeSpins.startMultiplier,
    featureWin: 0,
  }
}

/** Created by AA-025. Modified by AA-026. */
export function playPaidSpin(
  session: { balance: number, round?: SavedRound | null },
  lineBet: number,
  draw?: IntegerDraw,
) {
  if (session.round?.complete === false) return rejectBet('ROUND_IN_PROGRESS')

  // Keep the stake local until the rules have scored the stops.
  const bet = placeBet({ balance: session.balance }, lineBet, draw)
  if ('error' in bet) return bet

  const { win: winCredits, lineWins, scatter, wildsInView, ...details } =
    resolvePaidSpin(bet.stops, gameData.reelSets.base)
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

  const freeSpins = startFreeSpins(spin.freeSpinsAwarded)
  const complete = freeSpins === null
  const round: Round = {
    id: randomUUID(),
    lineBet,
    totalBet: bet.totalBet,
    complete,
    acknowledged: complete,
    totalWin: winMinorUnits,
    capped: false,
    freeSpins,
  }

  session.round = complete ? null : structuredClone({ ...round, spins: [spin] })
  session.balance = complete ? bet.balance + winMinorUnits : bet.balance
  return { balance: session.balance, round, spin }
}
