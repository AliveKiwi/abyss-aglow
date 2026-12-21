import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin, Round } from '../protocol/round'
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
 * Advance one quiet spin. The screen score is in credits and the bet stays in cents.
 * Created by AA-032.
 */
export function resolveFreeSpin(stops: readonly number[], state: FreeSpinState) {
  const { lineBet, freeSpins } = state
  if (!freeSpins || freeSpins.remaining <= 0) throw new RangeError('No free spins remaining')

  const result = scoreStops(stops, gameData.reelSets.freeSpins)
  const played = freeSpins.played + 1
  const remaining = freeSpins.remaining - 1

  return {
    spin: {
      type: 'free' as const,
      index: played,
      ...result,
      multiplier: freeSpins.multiplier,
      freeSpinsRemaining: remaining,
    },
    next: { lineBet, freeSpins: { ...freeSpins, played, remaining } },
  }
}
