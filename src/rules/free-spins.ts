import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin } from '../protocol/round'

type PaidAward = Pick<PaidSpin, 'type' | 'freeSpinsAwarded'>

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
