import presentation from '../data/presentation.json' with { type: 'json' }
import { landingAt, type Landing } from './stop'

const { slamStop, speed, stop } = presentation.reels

/** Created by AA-067. */
export function slamRemaining(plan: Landing[], now: number, minSpinTimeMs: number) {
  // We get here only when both the press and the answer have arrived.
  const ready = Math.max(now, minSpinTimeMs)
  const impact = ready + slamStop.stopAllWithin
  for (const landing of plan) {
    if (landing.hit) continue
    if (landing.seated) {
      // Keep the distance left on a braking strip, even if it is already sharp.
      const remaining = landing.impact - now
      landing.approachSpeed = landingAt(landing, now).speed * remaining / (impact - now)
      landing.brakeAt = now
    } else {
      landing.brakeAt = ready
      landing.approachSpeed = speed
    }
    landing.holdAt = undefined
    landing.impact = impact
    landing.settleAt = impact + stop.settle
  }
}
