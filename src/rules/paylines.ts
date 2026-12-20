type ReelColumn = readonly string[]
type Payline = readonly number[]

export function tracePayline(
  window: readonly ReelColumn[],
  paths: readonly Payline[],
  lineNumber: number,
) {
  if (!Number.isInteger(lineNumber) || lineNumber < 1 || lineNumber > paths.length) {
    throw new RangeError('Invalid payline number')
  }

  const rows = paths[lineNumber - 1]
  return rows.map((row, reel) => ({
    symbol: window[reel][row],
    position: [reel, row] as const,
  }))
}
