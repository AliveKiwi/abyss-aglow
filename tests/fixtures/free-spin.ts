import qa from './qa-forcing.json' with { type: 'json' }

/** Created by AA-081. */
export function freeStops(id: string) {
  // Callback created by AA-043.
  const screen = qa.scenarios.find(example => example.id === id)
  if (screen?.reelSet !== 'freeSpins') throw new Error(`Missing free-spin scenario: ${id}`)
  return [...screen.stops]
}

/** Created by AA-043. Modified by AA-044, AA-080, AA-081. */
export function freeDraw(id: string) {
  const stops = freeStops(id)
  let reel = 0
  // Callback created by AA-043. Modified by AA-081.
  return () => stops[reel++]
}
