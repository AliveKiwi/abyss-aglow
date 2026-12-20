type ReelStrip = readonly string[]
export type ReelWindow = readonly (readonly string[])[]

export function readReel(strip: ReelStrip, topStop: number) {
  if (!Number.isInteger(topStop) || topStop < 0 || topStop >= strip.length) {
    throw new RangeError('Invalid reel stop')
  }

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
