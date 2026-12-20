import { randomUUID } from 'node:crypto'
import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { resolvePaidSpin } from '../../rules/paid-spin'
import { placeBet } from './place-bet'
import type { IntegerDraw } from './stops'

export function playPaidSpin(session: { balance: number }, lineBet: number, draw?: IntegerDraw) {
  // Keep the stake local until the rules have scored the stops.
  const bet = placeBet({ balance: session.balance }, lineBet, draw)
  if ('error' in bet) return bet

  const { win: winCredits, lineWins, scatter, wildsInView, ...details } =
    resolvePaidSpin(bet.stops, gameData.reelSets.base)
  const toMinorUnits = (credits: number) => credits * lineBet
  const winMinorUnits = toMinorUnits(winCredits)
  const spin = {
    ...details,
    lineWins: lineWins.map(line => ({ ...line, amount: toMinorUnits(line.pay) })),
    scatter: scatter && { ...scatter, amount: toMinorUnits(scatter.pay) },
    win: winMinorUnits,
  }

  const complete = spin.freeSpinsAwarded === 0
  const round = {
    id: randomUUID(),
    lineBet,
    totalBet: bet.totalBet,
    complete,
    acknowledged: complete,
    totalWin: winMinorUnits,
    capped: false,
    freeSpins: null,
  }

  session.balance = complete ? bet.balance + winMinorUnits : bet.balance
  return { balance: session.balance, round, spin }
}
