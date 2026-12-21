import { randomInt } from 'node:crypto'
import type { ReelStrip } from '../../rules/window'

export type IntegerDraw = (maxExclusive: number) => number

/** Created by AA-023. Modified by AA-024. */
export function drawStops(strips: readonly ReelStrip[], draw: IntegerDraw = randomInt) {
  // Callback created by AA-023.
  return strips.map(strip => draw(strip.length))
}
