import { assert } from 'vitest'
import qa from './qa-forcing.json' with { type: 'json' }

/** Created by AA-043. Modified by AA-044. */
export function freeDraw(id: string) {
  // Callback created by AA-043.
  const screen = qa.scenarios.find(example => example.id === id)
  assert(screen?.reelSet === 'freeSpins')
  let reel = 0
  // Callback created by AA-043.
  return () => screen.stops[reel++]
}
