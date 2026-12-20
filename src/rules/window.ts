export function readReel(strip: readonly string[], topStop: number) {
  if (!Number.isInteger(topStop) || topStop < 0 || topStop >= strip.length) {
    throw new RangeError('Invalid reel stop')
  }

  return [0, 1, 2].map(rowIndex => {
    const stripIndex = (topStop + rowIndex) % strip.length
    return strip[stripIndex]
  })
}
