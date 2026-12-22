import qa from './qa-forcing.json' with { type: 'json' }

/** Created by AA-043. Modified by AA-044, AA-080. */
export function freeDraw(id: string) {
  // Callback created by AA-043.
  const screen = qa.scenarios.find(example => example.id === id)
  if (screen?.reelSet !== 'freeSpins') throw new Error(`Missing free-spin scenario: ${id}`)
  let reel = 0
  // Callback created by AA-043.
  return () => screen.stops[reel++]
}
