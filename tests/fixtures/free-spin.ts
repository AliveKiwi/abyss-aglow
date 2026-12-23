import qa from './qa-forcing.json' with { type: 'json' }

/** Created by AA-081. Modified by AA-085, AA-105. */
export function freeStops(id: string) {
  // Keep the three Jacks from case 19 but remove the two extra Wilds on reels four and five.
  if (id === 'free_half_bet') return [18, 10, 18, 11, 12]
  // The four-Scatter example from AA-035 fills the gap between the two named QA cases.
  if (id === 'free_retrigger_4') return [28, 11, 20, 6, 15]
  // AA-034 pays two lines and three Scatters after adding a Wild.
  if (id === 'free_retrigger_wild') return [41, 37, 16, 6, 15]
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
