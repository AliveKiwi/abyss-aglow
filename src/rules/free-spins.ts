import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { advanceMultiplier } from './multiplier'
import type { resolvePaidSpin } from './paid-spin'
import { creditFreeSpin } from './round-total'
import { scoreStops } from './score-window'

type PaidAward = Pick<ReturnType<typeof resolvePaidSpin>, 'type' | 'win' | 'freeSpinsAwarded'>
type FreeSpinState = ReturnType<typeof startFreeSpins>

/**
 * Start the round total with the paid win in credits. The line bet is in minor units.
 * Created by AA-026. Modified by AA-031, AA-036.
 */
export function startFreeSpins(spin: PaidAward, lineBet: number) {
  const awarded = spin.freeSpinsAwarded
  const freeSpins = awarded === 0 ? null : {
    awarded,
    played: 0,
    remaining: awarded,
    multiplier: gameData.freeSpins.startMultiplier,
    featureWin: 0,
  }

  return { lineBet, totalWin: spin.win, freeSpins }
}

/**
 * Pay this spin at the new Lure Multiplier. Both pay and multipliedPay are in credits.
 * Keep the full awards for display even when the round cap ends the feature.
 * Created by AA-032. Modified by AA-033, AA-034, AA-035, AA-036, AA-037.
 */
export function resolveFreeSpin(stops: readonly number[], state: FreeSpinState) {
  const { lineBet, freeSpins } = state
  if (!freeSpins || freeSpins.remaining <= 0) throw new RangeError('No free spins remaining')

  const result = scoreStops(stops, gameData.reelSets.freeSpins)
  const meter = advanceMultiplier(freeSpins.multiplier, result.wildsInView)

  /** Created by AA-034. */
  function multiplyAward<T extends { pay: number }>(award: T) {
    return { ...award, multipliedPay: award.pay * meter.multiplier }
  }

  const lineWins = result.lineWins.map(multiplyAward)
  const scatter = result.scatter && multiplyAward(result.scatter)
  let uncappedWin = scatter?.multipliedPay ?? 0
  for (const line of lineWins) uncappedWin += line.multipliedPay

  const { totalWin, featureWin, creditedWin, capReached } = creditFreeSpin({
    totalWin: state.totalWin,
    featureWin: freeSpins.featureWin,
  }, uncappedWin)

  const extraSpins = result.freeSpinsAwarded
  const awarded = freeSpins.awarded + extraSpins
  const played = freeSpins.played + 1
  const remaining = capReached ? 0 : freeSpins.remaining - 1 + extraSpins

  return {
    spin: {
      type: 'free' as const,
      index: played,
      ...result,
      ...meter,
      lineWins,
      scatter,
      win: creditedWin,
      ...(capReached && { capReached, uncappedWin }),
      freeSpinsRemaining: remaining,
    },
    next: {
      lineBet,
      totalWin,
      capped: capReached,
      complete: remaining === 0,
      freeSpins: { awarded, played, remaining, multiplier: meter.multiplier, featureWin },
    },
  }
}
