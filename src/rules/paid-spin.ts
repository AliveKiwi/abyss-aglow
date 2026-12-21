import { scoreStops } from './score-window'
import type { ReelStrip } from './window'

/**
 * Both win and pay are in credits. One credit equals one line bet.
 * Created by AA-022. Modified by AA-032.
 */
export function resolvePaidSpin(stops: readonly number[], baseStrips: readonly ReelStrip[]) {
  return { type: 'base' as const, ...scoreStops(stops, baseStrips), multiplier: 1 }
}
