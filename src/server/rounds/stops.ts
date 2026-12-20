import { randomInt } from 'node:crypto'
import type { ReelStrip } from '../../rules/window'

export function drawStops(
  strips: readonly ReelStrip[],
  draw: (maxExclusive: number) => number = randomInt,
) {
  return strips.map(strip => draw(strip.length))
}
