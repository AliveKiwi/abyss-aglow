import type { Ticker } from 'pixi.js'
import type { createMotionClock } from './clock'

/** Created by AA-057. Modified by AA-107. */
export function connectMotionClock(ticker: Ticker, clock: ReturnType<typeof createMotionClock>) {
  let state: 'running' | 'paused' | 'resuming' = 'running'

  // Callback created by AA-057.
  ticker.add(({ elapsedMS }) => {
    if (state === 'running') clock.advance(elapsedMS)
    // The first frame back can include the entire time the tab was hidden.
    if (state === 'resuming') state = 'running'
  })

  /** Created by AA-057. Modified by AA-107. */
  return function pauseMotion(paused: boolean) {
    state = paused ? 'paused' : 'resuming'
    if (paused) ticker.stop()
    else ticker.start()
  }
}
