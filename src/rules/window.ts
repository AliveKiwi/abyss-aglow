export type ReelStrip = readonly string[]
export type ReelWindow = readonly (readonly string[])[]

/** Created by AA-029. */
export function isReelStop(strip: ReelStrip, stop: unknown): stop is number {
  return typeof stop === 'number' && Number.isInteger(stop) && stop >= 0 && stop < strip.length
}

/** Created by AA-014. Modified by AA-015, AA-029. */
export function readReel(strip: ReelStrip, topStop: number) {
  if (!isReelStop(strip, topStop)) throw new RangeError('Invalid reel stop')

  // Callback created by AA-014.
  return [0, 1, 2].map(rowIndex => {
    const stripIndex = (topStop + rowIndex) % strip.length
    return strip[stripIndex]
  })
}

/** Created by AA-015. */
export function buildWindow(strips: readonly ReelStrip[], stops: readonly number[]) {
  if (strips.length !== 5 || stops.length !== strips.length) {
    throw new RangeError('Expected five reels and one stop per reel')
  }

  // Callback created by AA-015.
  return strips.map((strip, reelIndex) => readReel(strip, stops[reelIndex]))
}

/** Created by AA-021. */
export function findSymbolPositions(window: ReelWindow, target: string) {
  const positions = []
  for (const [reel, column] of window.entries()) {
    for (const [row, symbol] of column.entries()) {
      if (symbol === target) positions.push([reel, row] as const)
    }
  }
  return positions
}
