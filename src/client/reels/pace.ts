import presentation from '../data/presentation.json' with { type: 'json' }

export type Pace = { quick: boolean, minSpinTimeMs: number }
export const normalPace: Pace = { quick: false, minSpinTimeMs: 0 }

/** Created by AA-066. */
export function stopPace({ quick, minSpinTimeMs }: Pace, replyAt: number, reels: number) {
  const { firstStopAt, stopInterval } = quick ? presentation.reels.quick : presentation.reels.normal
  // Budget the ordinary gaps before adding any result-dependent Scatter holds.
  const earliest = minSpinTimeMs - (reels - 1) * stopInterval
  return { first: Math.max(firstStopAt, replyAt, earliest), stopInterval }
}
