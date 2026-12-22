import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin } from '../../protocol/round'
import layout from '../data/layout.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }

const { normal, accelerate, speed, stop, anticipation } = presentation.reels
export type ReelResult = Pick<PaidSpin, 'stops' | 'window'>

/** Created by AA-061. Modified by AA-063, AA-064, AA-065. */
export function planStops(spin: ReelResult, replyAt: number, set: keyof typeof math.reelSets = 'base') {
  let impact = Math.max(normal.firstStopAt, replyAt)
  let scatters = 0
  // Callback created by AA-061. Modified by AA-063, AA-064, AA-065.
  return math.reelSets[set].map((symbols, i) => {
    const target = spin.stops[i]
    const column = spin.window[i]
    if (!Number.isInteger(target) || target < 0 || target >= symbols.length
      || column?.length !== math.grid.rows) throw new Error('Invalid reel stop')
    for (let row = 0; row < math.grid.rows; row++) {
      if (column[row] !== symbols[(target + row) % symbols.length]) {
        throw new Error('Reel stop disagrees with window')
      }
    }
    const holdAt = scatters >= 2 ? impact : undefined
    if (i) impact += normal.stopInterval
    if (holdAt !== undefined) impact += anticipation.extraTime
    if (column.includes('SC')) scatters++
    return {
      target, column, impact, holdAt,
      approachSpeed: holdAt === undefined ? speed : speed * anticipation.speedFactor,
      brakeAt: Math.max(replyAt, impact - accelerate),
      settleAt: impact + stop.settle, seated: false, hit: false, settled: false,
    }
  })
}

export type Landing = ReturnType<typeof planStops>[number]

/** Created by AA-061. Modified by AA-065. */
export function landingAt({ target, impact, brakeAt, approachSpeed }: Landing, now: number) {
  const remaining = Math.max(0, impact - now)
  const velocity = remaining ? approachSpeed * remaining / (impact - brakeAt) : 0
  const travel = velocity * remaining / 2000
  const t = Math.max(0, 1 - Math.max(0, now - impact) / stop.settle)
  // The remaining distance on a back-out ease reaches zero at rest.
  const back = 1.70158
  const offset = stop.overshoot * t * t * ((1 + back) * t - back)
  return { top: target + (travel - offset) / layout.landscape.reels.cell, speed: velocity }
}
