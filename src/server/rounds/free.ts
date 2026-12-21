import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { FreeSpin, Round } from '../../protocol/round'
import { resolveFreeSpin } from '../../rules/free-spins'
import type { SessionSnapshot } from '../session/open'
import { settleRound } from './settle'
import { drawStops, type IntegerDraw } from './stops'

const noRound = {
  error: { code: 'NO_ROUND_IN_PROGRESS', message: 'No matching open round.', retryable: false },
} as const

/** Created by AA-040. Modified by AA-041, AA-043. */
export function playFreeSpin(session: SessionSnapshot, roundId: string, draw?: IntegerDraw) {
  const saved = session.round
  if (!saved?.freeSpins || saved.id !== roundId || saved.complete || saved.freeSpins.remaining <= 0) {
    return noRound
  }

  const { lineBet, freeSpins, spins } = saved
  const stops = drawStops(gameData.reelSets.freeSpins, draw)
  // Only the rules work in credits. The saved totals are in minor units.
  const { spin: result, next } = resolveFreeSpin(stops, {
    lineBet,
    totalWin: saved.totalWin / lineBet,
    freeSpins: { ...freeSpins, featureWin: freeSpins.featureWin / lineBet },
  })

  /** Created by AA-040. */
  function withAmount<T extends { multipliedPay: number }>(award: T) {
    return { ...award, amount: award.multipliedPay * lineBet }
  }

  const { wildsInView, freeSpinsRemaining, lineWins, scatter, uncappedWin, ...details } = result
  const spin: FreeSpin = {
    ...details,
    lineWins: lineWins.map(withAmount),
    scatter: scatter && withAmount(scatter),
    win: result.win * lineBet,
    ...(uncappedWin !== undefined && { uncappedWin: uncappedWin * lineBet }),
  }
  const round: Round = {
    id: saved.id,
    totalBet: saved.totalBet,
    acknowledged: false,
    ...next,
    totalWin: next.totalWin * lineBet,
    freeSpins: { ...next.freeSpins, featureWin: next.freeSpins.featureWin * lineBet },
  }
  session.round = { ...structuredClone(round), spins: [...spins, structuredClone(spin)] }
  settleRound(session, round)
  return { balance: session.balance, round, spin }
}
