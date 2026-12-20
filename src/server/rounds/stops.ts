import { randomInt } from 'node:crypto'
import type { ReelStrip } from '../../rules/window'

export type IntegerDraw = (maxExclusive: number) => number

export function drawStops(strips: readonly ReelStrip[], draw: IntegerDraw = randomInt) {
  return strips.map(strip => draw(strip.length))
}
