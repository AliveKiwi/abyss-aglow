import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin, Round } from '../protocol/round'
import { advanceMultiplier } from './multiplier'
import { scoreStops } from './score-window'

type PaidAward = Pick<PaidSpin, 'type' | 'freeSpinsAwarded'>
type FreeSpinState = Pick<Round, 'lineBet' | 'freeSpins'>

/** Created by AA-026. Modified by AA-031. */
export function startFreeSpins(spin: PaidAward, lineBet: number) {
  const awarded = spin.freeSpinsAwarded
  if (awarded === 0) return { lineBet, freeSpins: null }

  return {
    lineBet,
    freeSpins: {
      awarded,
      played: 0,
      remaining: awarded,
      multiplier: gameData.freeSpins.startMultiplier,
      featureWin: 0,
    },
  }
}

/**
 * Pay this spin at the new Lure Multiplier. Both pay and multipliedPay are in credits.
 * A retrigger extends the same feature, even on its last spin.
 * Created by AA-032. Modified by AA-033, AA-034, AA-035.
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
  let win = scatter?.multipliedPay ?? 0
  for (const line of lineWins) win += line.multipliedPay

  const extraSpins = result.freeSpinsAwarded
  const awarded = freeSpins.awarded + extraSpins
  const played = freeSpins.played + 1
  const remaining = freeSpins.remaining - 1 + extraSpins

  return {
    spin: {
      type: 'free' as const,
      index: played,
      ...result,
      ...meter,
      lineWins,
      scatter,
      win,
      freeSpinsRemaining: remaining,
    },
    next: {
      lineBet,
      freeSpins: { ...freeSpins, awarded, played, remaining, multiplier: meter.multiplier },
    },
  }
}
