export type ReelStrip = readonly string[]
export type ReelWindow = readonly (readonly string[])[]

export function isReelStop(strip: ReelStrip, stop: unknown): stop is number {
  return typeof stop === 'number' && Number.isInteger(stop) && stop >= 0 && stop < strip.length
}

export function readReel(strip: ReelStrip, topStop: number) {
  if (!isReelStop(strip, topStop)) throw new RangeError('Invalid reel stop')

  return [0, 1, 2].map(rowIndex => {
    const stripIndex = (topStop + rowIndex) % strip.length
    return strip[stripIndex]
  })
}

export function buildWindow(strips: readonly ReelStrip[], stops: readonly number[]) {
  if (strips.length !== 5 || stops.length !== strips.length) {
    throw new RangeError('Expected five reels and one stop per reel')
  }

  return strips.map((strip, reelIndex) => readReel(strip, stops[reelIndex]))
}

export function findSymbolPositions(window: ReelWindow, target: string) {
  const positions = []
  for (const [reel, column] of window.entries()) {
    for (const [row, symbol] of column.entries()) {
      if (symbol === target) positions.push([reel, row] as const)
    }
  }
  return positions
}
